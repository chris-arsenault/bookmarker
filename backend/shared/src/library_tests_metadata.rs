use super::*;

#[tokio::test]
async fn in_memory_list_returns_text_preview_without_full_body() {
    let service = InMemoryLibraryService::new();
    let plain_text = long_text();

    service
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
                client_capture_id: Some("snippet-preview-only".to_string()),
            },
        )
        .await
        .unwrap();

    let item = service
        .list_items(&user(), &ListItemsQuery::default())
        .await
        .unwrap()
        .remove(0);
    let text = item.text.unwrap();
    assert_eq!(text.plain_text, text_preview(&plain_text));
    assert_eq!(text.html, None);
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
