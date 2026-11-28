create table publisher
(
    publisher_id   integer      not null
        primary key,
    publisher_name varchar(255) not null
);

alter table publisher
    owner to postgres;