output "deploy_role_arn" {
  description = "Set as the AWS_ROLE_ARN GitHub repository variable."
  value       = aws_iam_role.deploy.arn
}

output "router_function_arn" {
  description = "Attach to the distribution's default behaviour as a viewer-request function."
  value       = aws_cloudfront_function.router.arn
}

output "html_cache_policy_id" {
  description = "Cache policy for HTML and JSON paths."
  value       = aws_cloudfront_cache_policy.html.id
}
