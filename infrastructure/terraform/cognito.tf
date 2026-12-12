module "cognito_app" {
  source  = "git::https://github.com/chris-arsenault/ahara-tf-patterns.git//modules/cognito-app"
  name    = "${local.prefix}-app"
  cognito = module.ctx.cognito

  # The site signs in on the pool's managed login pages. The Android app
  # (USER_PASSWORD_AUTH) and the desktop app (SRP) sign in with a password.
  public_oauth_client = true
  callback_urls       = ["https://${local.frontend_hostname}/"]
  logout_urls         = ["https://${local.frontend_hostname}/"]
  keep_password_auth  = true
}

resource "aws_ssm_parameter" "auth_trigger_client" {
  name  = "/ahara/auth-trigger/clients/linkdrop-app"
  type  = "String"
  value = module.cognito_app.client_id
}
