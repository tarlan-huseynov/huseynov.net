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
