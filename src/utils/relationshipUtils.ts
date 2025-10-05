import { supabase, RelationshipType } from '../lib/supabase';

export function getReciprocalRelationship(type: RelationshipType): RelationshipType | null {
  const reciprocalMap: Record<RelationshipType, RelationshipType | null> = {
    parent: 'child',
    child: 'parent',
    spouse: 'spouse',
    sibling: 'sibling',
    cousin: 'cousin',
    aunt_uncle: 'nephew_niece',
    nephew_niece: 'aunt_uncle',
    godparent: null,
  };

  return reciprocalMap[type];
}

export async function createBidirectionalRelationship(
  fromPersonId: string,
  toPersonId: string,
  relationshipType: RelationshipType
): Promise<{ success: boolean; error?: string }> {
  try {
    const reciprocalType = getReciprocalRelationship(relationshipType);
    const isSymmetric = relationshipType === reciprocalType;

    const relationsToInsert: Array<{
      person1_id: string;
      person2_id: string;
      relationship_type: RelationshipType;
    }> = [];

    if (isSymmetric) {
      relationsToInsert.push({
        person1_id: fromPersonId,
        person2_id: toPersonId,
        relationship_type: relationshipType,
      });
    } else {
      relationsToInsert.push({
        person1_id: fromPersonId,
        person2_id: toPersonId,
        relationship_type: relationshipType,
      });

      if (reciprocalType) {
        relationsToInsert.push({
          person1_id: toPersonId,
          person2_id: fromPersonId,
          relationship_type: reciprocalType,
        });
      }
    }

    const { error } = await supabase
      .from('family_relationships')
      .insert(relationsToInsert);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Erreur inconnue'
    };
  }
}

export async function deleteBidirectionalRelationship(
  person1_id: string,
  person2_id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from('family_relationships')
      .delete()
      .or(`and(person1_id.eq.${person1_id},person2_id.eq.${person2_id}),and(person1_id.eq.${person2_id},person2_id.eq.${person1_id})`);

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Erreur inconnue'
    };
  }
}

export async function updateBidirectionalRelationship(
  person1_id: string,
  person2_id: string,
  oldRelationshipType: RelationshipType,
  newRelationshipType: RelationshipType
): Promise<{ success: boolean; error?: string }> {
  const deleteResult = await deleteBidirectionalRelationship(person1_id, person2_id);
  if (!deleteResult.success) {
    return deleteResult;
  }

  return await createBidirectionalRelationship(person1_id, person2_id, newRelationshipType);
}
