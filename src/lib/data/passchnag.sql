SELECT id, email, role, password_hash
FROM users
WHERE role = 'admin' OR LOWER(email) = LOWER('admin@yourdomain.com');

node --input-type=module -e "import { hashPassword } from './src/lib/server/password.js'; console.log(await hashPassword('newcode'));"

UPDATE admin_users
SET password_hash = 'hashcode', created_at = NOW()
WHERE LOWER(email) = LOWER('@gmail.com');