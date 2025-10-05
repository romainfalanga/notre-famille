/*
  # Add gender field and expand relationship types

  ## Overview
  This migration adds a gender field to family members and expands relationship types
  to include child and nephew/niece relationships.

  ## Changes to Tables
  
  ### Updates to `family_members` table
  - Add `gender` field with values: 'male', 'female', 'other', or null
    - male: Homme
    - female: Femme
    - other: Autre
    - null: Non spécifié

  ### Updates to `family_relationships` table
  - Add new relationship types:
    - 'child' - Child to parent relationship (inverse of parent)
    - 'nephew_niece' - Nephew/niece to aunt/uncle (inverse of aunt_uncle)

  ## Notes
  - Gender is optional to maintain backward compatibility
  - Child and nephew_niece are complementary relationships to parent and aunt_uncle
  - For child: person1 is child, person2 is parent
  - For nephew_niece: person1 is nephew/niece, person2 is aunt/uncle
*/

-- Add gender column to family_members
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'family_members' AND column_name = 'gender'
  ) THEN
    ALTER TABLE family_members 
    ADD COLUMN gender text 
    CHECK (gender IN ('male', 'female', 'other'));
  END IF;
END $$;

-- Update relationship_type constraint to include new types
DO $$ 
BEGIN
  -- Drop old constraint
  IF EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage 
    WHERE table_name = 'family_relationships' AND column_name = 'relationship_type'
  ) THEN
    ALTER TABLE family_relationships DROP CONSTRAINT IF EXISTS family_relationships_relationship_type_check;
  END IF;

  -- Add new constraint with expanded types
  ALTER TABLE family_relationships 
  ADD CONSTRAINT family_relationships_relationship_type_check 
  CHECK (relationship_type IN ('parent', 'child', 'spouse', 'sibling', 'cousin', 'aunt_uncle', 'nephew_niece', 'godparent'));
END $$;