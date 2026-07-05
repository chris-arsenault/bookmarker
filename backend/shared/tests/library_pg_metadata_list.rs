#[path = "support/sqlx.rs"]
mod sqlx_support;

use shared::auth::UserContext;
use shared::db::{
    LINKDROP_CAPTURE_IDEMPOTENCY_MIGRATION, LINKDROP_IMAGE_ITEMS_MIGRATION,
    LINKDROP_INBOX_STATUS_MIGRATION, LINKDROP_ITEM_TITLES_MIGRATION, LINKDROP_MODEL_MIGRATION,
    LINKDROP_TEXT_SNIPPET_MIGRATION,
};
use shared::library::{text_preview, CaptureTextRequest, LibraryService, ListItemsQuery};
use shared::library_pg::PgLibraryService;
use sqlx_support::{database_url, psql, setup_sqlx_postgres};

#[tokio::test]
async fn pg_list_items_returns_text_preview_without_full_body() {
    let container = setup_sqlx_postgres();
    apply_migrations(&container.name);
    let pool = sqlx::PgPool::connect(&database_url(&container))
        .await
        .unwrap();
    let service = PgLibraryService::new(pool);
    let plain_text = long_text();

    let captured = service
        .capture_text(
            &user(),
            CaptureTextRequest {
                plain_text: plain_text.clone(),
                title: None,
                html: Some("<p>full html</p>".to_string()),
                source_app: None,
                source_device: None,
                capture_method: None,
                tags: Vec::new(),
                client_capture_id: Some("snippet-pg-preview-only".to_string()),
            },
        )
        .await
        .unwrap();

    let listed = service
        .list_items(&user(), &ListItemsQuery::default())
        .await
        .unwrap()
        .into_iter()
        .find(|item| item.id == captured.item.summary.id)
        .unwrap();
    let listed_text = listed.text.unwrap();
    assert_eq!(listed_text.plain_text, text_preview(&plain_text));
    assert_eq!(listed_text.html, None);

    let detail = service
        .get_item(&user(), captured.item.summary.id)
        .await
        .unwrap();
    let detail_text = detail.summary.text.unwrap();
    assert_eq!(detail_text.plain_text, plain_text);
    assert_eq!(detail_text.html.as_deref(), Some("<p>full html</p>"));
}

fn apply_migrations(container_name: &str) {
    for migration in [
        LINKDROP_MODEL_MIGRATION,
        LINKDROP_CAPTURE_IDEMPOTENCY_MIGRATION,
        LINKDROP_INBOX_STATUS_MIGRATION,
        LINKDROP_TEXT_SNIPPET_MIGRATION,
        LINKDROP_ITEM_TITLES_MIGRATION,
        LINKDROP_IMAGE_ITEMS_MIGRATION,
    ] {
        psql(container_name, migration);
    }
}

fn user() -> UserContext {
    UserContext {
        sub: "user-sub".to_string(),
        email: None,
        username: None,
        groups: Vec::new(),
    }
}

fn long_text() -> String {
    (0..80)
        .map(|index| format!("word{index}"))
        .collect::<Vec<_>>()
        .join(" ")
}
