import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

/**
 * Password hashing utilities backed by bcrypt.
 * Plaintext passwords are never persisted or written to logs.
 */
export const hashPassword = async (plainTextPassword) =>
  bcrypt.hash(plainTextPassword, env.security.bcryptSaltRounds);

export const verifyPassword = async (plainTextPassword, passwordHash) =>
  bcrypt.compare(plainTextPassword, passwordHash);
