variable "account_id" {
  description = "AWS account that owns the hosting. Guards against a wrong-account apply."
  type        = string
  default     = "166733594871"
}

variable "region" {
  description = "Region of the content bucket. CloudFront itself is global."
  type        = string
  default     = "eu-central-1"
}

variable "bucket_name" {
  description = "Existing origin bucket. Not managed here."
  type        = string
  default     = "tarlan-resume-webpage"
}

variable "distribution_id" {
  description = "Existing CloudFront distribution serving huseynov.net. Not managed here."
  type        = string
  default     = "EF9D46NNIFNJA"
}

variable "github_repository" {
  description = "owner/repo permitted to assume the deploy role."
  type        = string
  default     = "tarlan-huseynov/huseynov.net"
}

variable "deploy_branch" {
  description = "The only branch whose workflows may deploy."
  type        = string
  default     = "main"
}

variable "github_subject_prefix" {
  description = <<-DESC
    The subject prefix GitHub actually issues for this repository.

    This repository has IMMUTABLE SUBJECT CLAIMS enabled, so the prefix
    embeds the numeric owner and repository IDs rather than the plain
    owner/repo path. Confirmed with:

      gh api repos/OWNER/REPO/actions/oidc/customization/sub

    which returns use_immutable_subject: true and this sub_claim_prefix.
    The numeric IDs survive a rename of either the account or the
    repository, which is the point of the feature. Do not replace this with
    the conventional "repo:owner/repo" form: the token would not match.
  DESC
  type        = string
  default     = "repo:tarlan-huseynov@57084438/huseynov.net@1476060337"
}

variable "deploy_environment" {
  description = <<-DESC
    The GitHub environment the deploy job runs in. This determines the OIDC
    subject GitHub issues. The environment itself must carry a deployment
    branch policy restricting it to the deploy branch.
  DESC
  type        = string
  default     = "production"
}

variable "site_prefixes" {
  description = <<-DESC
    Object key patterns the deploy role may write. The bucket also holds
    unrelated objects, so this list is intentionally narrow rather than "*".
  DESC
  type        = list(string)
  default = [
    "index.html",
    "404.html",
    "version.json",
    "deploy-manifest.json",
    "robots.txt",
    "sitemap*.xml",
    "_astro/*",
    "images/*",
  ]
}
