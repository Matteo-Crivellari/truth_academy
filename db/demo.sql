insert into academy.people values
('10000000-0000-4000-8000-000000000001','Anna Rossi','venditore',true),
('10000000-0000-4000-8000-000000000002','Marco Bianchi','venditore',true),
('10000000-0000-4000-8000-000000000003','Elena Costa','area_manager',true),
('10000000-0000-4000-8000-000000000004','Luca Serra','sales_manager',true),
('10000000-0000-4000-8000-000000000005','Sara Riva','store_manager',true),
('10000000-0000-4000-8000-000000000006','Giorgio Verdi','master',true),
('10000000-0000-4000-8000-000000000007','Giulia Ferri','supermaster',true),
('10000000-0000-4000-8000-000000000008','Paolo Neri','venditore',false);
insert into academy.assignments (person_id,course_id)
select id,'basi-vendita' from academy.people where role in ('venditore','store_manager') and enabled;
