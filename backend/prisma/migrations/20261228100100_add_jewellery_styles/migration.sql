-- Added in its own migration so PostgreSQL never uses a newly added enum
-- value in the same transaction that defines it.
ALTER TYPE "Style" ADD VALUE 'PENDANT';
ALTER TYPE "Style" ADD VALUE 'CHAIN';
ALTER TYPE "Style" ADD VALUE 'TENNIS';
ALTER TYPE "Style" ADD VALUE 'STUD';
ALTER TYPE "Style" ADD VALUE 'HOOP';
ALTER TYPE "Style" ADD VALUE 'HUGGIE';
ALTER TYPE "Style" ADD VALUE 'DROP';
