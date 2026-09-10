-- =============================================================================
-- Utilisateur de test insere DIRECTEMENT dans auth-db (base 'auth').
--
-- Le hachage ci-dessous a ete produit avec BCrypt force 10, prefixe $2a$ :
-- exactement ce que produit `new BCryptPasswordEncoder()` dans SecurityConfig.
-- Il a ete verifie avec deux implementations independantes (python-bcrypt et
-- bcryptjs) : `matches("TestTransfer123!", hash)` renvoie true.
--
--   mot de passe en clair : TestTransfer123!
--   hachage               : $2a$10$peEe9lS/REriWBz8EdE4.exSA9dL66dwUJiBW2bjGse6LSHZpZQ1q
--
-- 'id' est volontairement omis : la colonne est une identite (JPA
-- GenerationType.IDENTITY), c'est PostgreSQL qui attribue la valeur et fait
-- avancer la sequence. Forcer un id casserait les insertions suivantes.
--
-- Idempotent : WHERE NOT EXISTS, aucune ligne existante n'est modifiee.
-- (PAS de ON CONFLICT (username) : la table n'a aucune contrainte UNIQUE sur
-- username -- seulement une PRIMARY KEY sur id, voir \d app_user -- donc
-- ON CONFLICT (username) echoue avec "no unique or exclusion constraint
-- matching the ON CONFLICT specification". WHERE NOT EXISTS ne necessite
-- aucune contrainte et ne modifie pas le schema.)
-- =============================================================================

INSERT INTO app_user (username, password_hash, roles)
SELECT 'test.transfer',
       '$2a$10$peEe9lS/REriWBz8EdE4.exSA9dL66dwUJiBW2bjGse6LSHZpZQ1q',
       'ROLE_USER'
WHERE NOT EXISTS (
    SELECT 1 FROM app_user WHERE username = 'test.transfer'
);

-- Verification : la ligne doit exister, le hachage commencer par $2a$10$
SELECT id, username, roles,
       left(password_hash, 7) AS prefixe_hash,
       length(password_hash)  AS longueur_hash
FROM app_user
WHERE username = 'test.transfer';
