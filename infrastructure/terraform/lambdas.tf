module "api" {
  source   = "git::https://github.com/chris-arsenault/ahara-tf-patterns.git//modules/alb-api"
  prefix   = local.prefix
  hostname = local.api_hostname

  vpc     = module.ctx.vpc
  alb     = module.ctx.alb
  cognito = module.ctx.cognito

  # Enforce linkdrop-app access on authenticated Cognito API routes.
  jwt_claims = [
    { name = "client_id", values = [local.web_client_id] },
    { name = "ahara_apps", format = "string-array", values = ["linkdrop-app"] },
    { name = "token_use", values = ["access"] },
  ]

  environment = local.common_env

  # The edge module (edge.tf) owns the hostname's DNS record.
  dns_record = false

  # Ahara API keys (app linkdrop-app), swapped for JWTs by the edge. The
  # token's aud is the API base URL registered in the ahara-auth app registry.
  key_auth = {
    issuer   = nonsensitive(data.aws_ssm_parameter.key_issuer.value)
    jwks     = nonsensitive(data.aws_ssm_parameter.key_jwks.value)
    audience = "https://${local.api_hostname}"
  }

  iam_policy = [jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:PutObject"]
        Resource = "${aws_s3_bucket.snapshots.arn}/*"
      },
      {
        Effect   = "Allow"
        Action   = ["lambda:InvokeFunction"]
        Resource = module.processing.function_arn
      }
    ]
  })]

  lambdas = {
    api = {
      binary = "${path.module}/../../backend/target/lambda/api/bootstrap"
      routes = [
        {
          priority      = local.alb_priorities.api_health
          paths         = ["/health"]
          methods       = ["GET", "HEAD"]
          authenticated = false
        },
        {
          priority      = local.alb_priorities.api_authenticated
          key_priority  = local.alb_priorities.api_key
          paths         = ["/*"]
          authenticated = true
        }
      ]
      tracing_mode = "Active"
      environment = {
        PROCESSING_FUNCTION_NAME = module.processing.function_name
        SNAPSHOT_BUCKET          = aws_s3_bucket.snapshots.id
      }
      reserved_concurrent_executions = local.lambda_reserved_concurrency.api
    }
  }
}

module "processing" {
  source = "git::https://github.com/chris-arsenault/ahara-tf-patterns.git//modules/lambda"

  name        = "${local.prefix}-processing"
  binary      = "${path.module}/../../backend/target/lambda/processing/bootstrap"
  role_arn    = module.api.role_arn
  timeout     = local.lambda_timeout_seconds.processing
  memory_size = local.lambda_memory_size.processing

  vpc = module.ctx.vpc

  environment = merge(local.common_env, {
    SNAPSHOT_BUCKET = aws_s3_bucket.snapshots.id
  })
}
