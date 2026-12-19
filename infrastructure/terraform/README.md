# Terraform

Terraform root for Linkdrop.

The root defines backend/provider settings and deploys Linkdrop through shared
Ahara modules:

| File                  | Purpose                                                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `context.tf`          | Reads shared VPC, ALB, Cognito, RDS, and Route 53 context through `platform-context`.                                      |
| `ssm.tf`              | Reads per-project database credentials from `/ahara/db/linkdrop/*`.                                                        |
| `cognito.tf`          | Reads the shared Ahara public PKCE web client ID from `/ahara-auth/web-client-id`.                                         |
| `edge.tf`             | Fronts `api.linkdrop.ahara.io` with CloudFront to swap Ahara API keys for key-issuer JWTs.                                 |
| `lambdas.tf`          | Deploys the ALB API Lambda (with `ahara_apps` Cognito claim checks and API key auth) and async processing Lambda.          |
| `frontend.tf`         | Deploys the React site and injects runtime config for API URL, app URL, product name, and Cognito IDs.                     |
| `snapshot_storage.tf` | Creates the private, versioned Linkdrop snapshot bucket.                                                                   |
| `alarms.tf`           | Creates CloudWatch `Errors` and `Throttles` alarms for the API and processing Lambdas.                                     |

Plan with credentials:

```bash
with-cred -- terraform -chdir=infrastructure/terraform plan -refresh=false -input=false -out=/tmp/linkdrop-m8.tfplan
```

This root consumes the shared Ahara VPC, ALB, RDS, Cognito user pool, NAT
gateway, API routing, and Terraform state bucket resources through platform
context and reusable modules.
