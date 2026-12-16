-- The Cow Print tee (design id 'cow'): orders store the design id, so the
-- design check has to know the new one. Its colour and fit come from the
-- Printify variant saved on the order, as for the other tees. Until this
-- runs, a Cow Print checkout fails at the insert and nothing is charged.
alter table tee_orders drop constraint tee_orders_design_check;
alter table tee_orders add constraint tee_orders_design_check
  check (design in ('big-s', 'built-rated-ranked', 'wordmark', 'sunset', 'cow'));
