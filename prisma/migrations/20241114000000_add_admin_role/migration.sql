-- Migration to add ADMIN role to UserRole enum
-- AlterEnum
ALTER TABLE `users` MODIFY `role` ENUM('CUSTOMER', 'MERCHANT', 'ADMIN') NOT NULL;
