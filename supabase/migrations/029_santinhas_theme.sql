begin;
alter table public.site_special_theme drop constraint site_special_theme_theme_check;
alter table public.site_special_theme add constraint site_special_theme_theme_check check(theme in ('ice','halloween','christmas','newyear','muertos','gta','santinhas'));
notify pgrst,'reload schema';
commit;
