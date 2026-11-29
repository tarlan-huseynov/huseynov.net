# huseynov.net delivery bootstrap.
#
# SCOPE: this configuration creates ONLY resources this project owns.
# It deliberately does NOT manage:
#   - the GitHub OIDC provider, which belongs to the awsbaku Terraform stack
#     (tagged Project=awsbaku, ManagedBy=terraform). It is read as a data
#     source. Managing it here would let a destroy in this project break
#     another project's deployments.
#   - the S3 bucket or the CloudFront distribution, which predate this repo
#     and serve live traffic. Their in-place changes are applied by
#     scripts/bootstrap-cloudfront.mjs, which backs up the current config
#     first and is reversible.

terraform {
  required_version = ">= 1.9.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.region
  # Guards against applying to the wrong account.
  allowed_account_ids = [var.account_id]
  default_tags {
    tags = {
      Project   = "huseynov.net"
      ManagedBy = "terraform"
      Repo      = var.github_repository
    }
  }
}

# The distribution and its ACM certificate are global/us-east-1 concerns.
provider "aws" {
  alias               = "us_east_1"
  region              = "us-east-1"
  allowed_account_ids = [var.account_id]
  default_tags {
    tags = {
      Project   = "huseynov.net"
      ManagedBy = "terraform"
      Repo      = var.github_repository
    }
  }
}

# Read-only. Never managed here. See the note above.
data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

data "aws_caller_identity" "current" {}

locals {
  bucket_arn = "arn:aws:s3:::${var.bucket_name}"
  dist_arn   = "arn:aws:cloudfront::${var.account_id}:distribution/${var.distribution_id}"

  # Only the prefixes this site owns. The bucket is shared with unrelated
  # objects, so the deploy role must never be able to touch everything.
  site_object_arns = [for p in var.site_prefixes : "${local.bucket_arn}/${p}"]
}

# ---------------------------------------------------------------------------
# Deployment role: assumed by GitHub Actions through OIDC, main branch only.
# ---------------------------------------------------------------------------

data "aws_iam_policy_document" "deploy_trust" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }

    # Audience must be exactly the STS audience.
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    # Exactly this repository, exactly this deployment context. No
    # wildcards, no forks, no pull_request context, no repo:*.
    #
    # The deploy job runs in the `production` environment, so GitHub issues
    # the subject as `...:environment:production`, NOT as
    # `...:ref:refs/heads/main`. The branch is still enforced: the
    # production environment carries a deployment branch policy that admits
    # only `main`, so the environment subject cannot be obtained from any
    # other branch. Both conditions must hold for a deploy to happen.
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values = [
        "repo:${var.github_repository}:environment:${var.deploy_environment}",
      ]
    }
  }
}

resource "aws_iam_role" "deploy" {
  name                 = "huseynov-net-gha-deploy"
  description          = "Publishes huseynov.net from GitHub Actions on main. Content only."
  assume_role_policy   = data.aws_iam_policy_document.deploy_trust.json
  max_session_duration = 3600
}

data "aws_iam_policy_document" "deploy_permissions" {
  # Listing is required to build the deploy manifest and find stale objects.
  statement {
    sid       = "ListSiteBucket"
    effect    = "Allow"
    actions   = ["s3:ListBucket"]
    resources = [local.bucket_arn]
  }

  # Object writes, scoped to the prefixes this site owns.
  statement {
    sid    = "WriteSiteObjects"
    effect = "Allow"
    actions = [
      "s3:GetObject",
      "s3:PutObject",
      "s3:DeleteObject",
      "s3:GetObjectVersion",
    ]
    resources = local.site_object_arns
  }

  # Invalidation on exactly this distribution. No cloudfront:* anywhere.
  statement {
    sid    = "InvalidateThisDistribution"
    effect = "Allow"
    actions = [
      "cloudfront:CreateInvalidation",
      "cloudfront:GetInvalidation",
    ]
    resources = [local.dist_arn]
  }
}

resource "aws_iam_role_policy" "deploy" {
  name   = "huseynov-net-deploy"
  role   = aws_iam_role.deploy.id
  policy = data.aws_iam_policy_document.deploy_permissions.json
}

# ---------------------------------------------------------------------------
# CloudFront function: canonical host + extensionless URL rewrite.
# Created here; attached to the distribution by the bootstrap script.
# ---------------------------------------------------------------------------

resource "aws_cloudfront_function" "router" {
  provider = aws.us_east_1

  name    = "huseynov-net-router"
  runtime = "cloudfront-js-2.0"
  comment = "Redirects www to the apex and maps extensionless paths to .html"
  publish = true
  code    = file("${path.module}/router.js")
}

# ---------------------------------------------------------------------------
# Cache policies: HTML must revalidate, hashed assets are immutable.
# ---------------------------------------------------------------------------

resource "aws_cloudfront_cache_policy" "html" {
  provider = aws.us_east_1

  name        = "huseynov-net-html"
  comment     = "HTML and JSON: always revalidate so a release is visible immediately"
  default_ttl = 0
  min_ttl     = 0
  max_ttl     = 60

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_brotli = true
    enable_accept_encoding_gzip   = true
    cookies_config { cookie_behavior = "none" }
    headers_config { header_behavior = "none" }
    query_strings_config { query_string_behavior = "none" }
  }
}
