-- xilas-learning — Migration: restringe execute de record_item_reviews para authenticated

revoke all on function public.record_item_reviews(uuid) from public, anon;
grant execute on function public.record_item_reviews(uuid) to authenticated;
