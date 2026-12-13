-- v1.23 (13 Dec 2026): remove the Ideas feature completely.
-- WARNING: this permanently deletes every submitted idea. It cannot be undone.
-- Re-runnable: safe to run more than once.
drop table if exists public.ideas cascade;
drop function if exists public.force_new_idea();
