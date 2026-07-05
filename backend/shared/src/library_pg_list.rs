use crate::auth::UserContext;
use crate::error::AppResult;
use crate::library::{LibraryItemSummary, ListItemsQuery};

use super::library_pg_filters::PgListFilters;
use super::library_pg_rows::ItemRow;
use super::library_pg_sql::{ITEM_METADATA_SELECT, LIST_ITEMS, LIST_ITEMS_ORDER, LIST_ITEMS_PAGE};
use super::{database_error, PgLibraryService};

pub(super) async fn list_items(
    service: &PgLibraryService,
    user: &UserContext,
    query: &ListItemsQuery,
) -> AppResult<Vec<LibraryItemSummary>> {
    let Some(user_id) = service.user_id(user).await? else {
        return Ok(Vec::new());
    };
    let filters = PgListFilters::from(query);
    let rows: Vec<ItemRow> = sqlx::query_as(&format!(
        "{ITEM_METADATA_SELECT}{LIST_ITEMS}{LIST_ITEMS_ORDER}{LIST_ITEMS_PAGE}"
    ))
    .bind(user_id)
    .bind(filters.platform.as_deref())
    .bind(filters.tag.as_deref())
    .bind(query.created_from)
    .bind(query.created_to)
    .bind(filters.archive_status)
    .bind(filters.watch_status)
    .bind(filters.inbox_status)
    .bind(filters.q.as_deref())
    .bind(query.limit)
    .bind(query.offset)
    .fetch_all(&service.db)
    .await
    .map_err(database_error)?;
    let mut items = Vec::with_capacity(rows.len());
    for row in rows {
        items.push(service.detail_from_row(row).await?.summary);
    }
    Ok(items)
}
