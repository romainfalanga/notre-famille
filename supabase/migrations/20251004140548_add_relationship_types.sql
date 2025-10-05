/*
  # Add relationship types to family relationships

  ## Overview
  This migration adds a relationship type field to the family_relationships table
  to support various types of family connections beyond just parent-child.

  ## Changes to Tables
  
  ### Updates to `family_relationships` table
  - Add `relationship_type` field with predefined types:
    - 'parent' - Parent to child relationship (default, maintains backward compatibility)
    - 'spouse' - Married or partnered relationship
    - 'sibling' - Brother or sister
    - 'cousin' - Cousin relationship
    - 'aunt_uncle' - Aunt or uncle to niece/nephew
    - 'godparent' - Godparent to godchild
  
  - Rename columns for clarity:
    - `parent_id` -> `person1_id` (the first person in the relationship)
    - `child_id` -> `person2_id` (the second person in the relationship)

  ## Notes
  - For parent-child: person1 is parent, person2 is child
  - For siblings/cousins: order doesn't matter (bidirectional)
  - For spouse: order doesn't matter (bidirectional)
  - For aunt_uncle: person1 is aunt/uncle, person2 is niece/nephew
  - For godparent: person1 is godparent, person2 is godchild
*/

-- Add relationship_type column with default value
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'family_relationships' AND column_name = 'relationship_type'
  ) THEN
    ALTER TABLE family_relationships 
    ADD COLUMN relationship_type text DEFAULT 'parent' 
    CHECK (relationship_type IN ('parent', 'spouse', 'sibling', 'cousin', 'aunt_uncle', 'godparent'));
  END IF;
END $$;

-- Rename parent_id to person1_id
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'family_relationships' AND column_name = 'parent_id'
  ) THEN
    ALTER TABLE family_relationships 
    RENAME COLUMN parent_id TO person1_id;
  END IF;
END $$;

-- Rename child_id to person2_id
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'family_relationships' AND column_name = 'child_id'
  ) THEN
    ALTER TABLE family_relationships 
    RENAME COLUMN child_id TO person2_id;
  END IF;
END $$;

-- Update the constraint names
DO $$ 
BEGIN
  -- Drop old constraint if exists
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'family_relationships' AND constraint_name = 'different_parent_child'
  ) THEN
    ALTER TABLE family_relationships DROP CONSTRAINT different_parent_child;
  END IF;

  -- Add new constraint
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'family_relationships' AND constraint_name = 'different_persons'
  ) THEN
    ALTER TABLE family_relationships 
    ADD CONSTRAINT different_persons CHECK (person1_id != person2_id);
  END IF;
END $$;

-- Drop old unique constraint
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'family_relationships' AND constraint_name = 'unique_parent_child'
  ) THEN
    ALTER TABLE family_relationships DROP CONSTRAINT unique_parent_child;
  END IF;
END $$;

-- Add new unique constraint (combination of both persons and type)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'family_relationships' AND constraint_name = 'unique_relationship'
  ) THEN
    ALTER TABLE family_relationships 
    ADD CONSTRAINT unique_relationship UNIQUE (person1_id, person2_id, relationship_type);
  END IF;
END $$;

-- Update indexes
DROP INDEX IF EXISTS idx_relationships_parent;
DROP INDEX IF EXISTS idx_relationships_child;

CREATE INDEX IF NOT EXISTS idx_relationships_person1 ON family_relationships(person1_id);
CREATE INDEX IF NOT EXISTS idx_relationships_person2 ON family_relationships(person2_id);
CREATE INDEX IF NOT EXISTS idx_relationships_type ON family_relationships(relationship_type);