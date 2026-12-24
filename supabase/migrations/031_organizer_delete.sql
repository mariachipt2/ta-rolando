begin;

grant delete on public.organizer_profiles to authenticated;

drop trigger if exists organizer_profiles_receipt on public.organizer_profiles;
create trigger organizer_profiles_receipt after insert or update or delete on public.organizer_profiles
  for each row execute function public.record_admin_save();

notify pgrst, 'reload schema';
commit;
