create table publisher
(
    publisher_id   integer      not null
        primary key,
    publisher_name varchar(255) not null
);

alter table publisher
    owner to postgres;

create table category
(
    category_id   serial
        primary key,
    category_name varchar(100) not null
        unique
);

alter table category
    owner to postgres;
