data "aws_ssm_parameter" "db_username" {
  name = "/ahara/db/linkdrop/username"
}

data "aws_ssm_parameter" "db_password" {
  name = "/ahara/db/linkdrop/password"
}

data "aws_ssm_parameter" "db_database" {
  name = "/ahara/db/linkdrop/database"
}

data "aws_ssm_parameter" "observability_otlp_http_endpoint" {
  name = "/ahara/observability/otlp-http-endpoint"
}

# Ahara API keys: the edge swaps them for JWTs from this issuer, which the ALB
# key rule checks.
data "aws_ssm_parameter" "key_issuer" {
  name = "/ahara-auth/key-issuer"
}

data "aws_ssm_parameter" "key_jwks" {
  name = "/ahara-auth/key-jwks"
}
