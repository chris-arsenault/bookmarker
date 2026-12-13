# CloudFront in front of the API, which swaps Ahara API keys for JWTs the ALB
# key rule checks. Every other request passes through unchanged.
module "edge" {
  source = "git::https://github.com/chris-arsenault/ahara-tf-patterns.git//modules/edge"

  hostname        = local.api_hostname
  certificate_arn = module.api.certificate_arn
  alb             = module.ctx.alb
}

# The API's A record pointed at the ALB. Moving it into the edge module
# updates it in place to CloudFront, so the hostname never goes away.
moved {
  from = module.api.aws_route53_record.this[0]
  to   = module.edge.aws_route53_record.this["A"]
}
