import { FamilyMember, FamilyRelationship } from '../lib/supabase';

export interface AncestorNode {
  member: FamilyMember;
  father: AncestorNode | null;
  mother: AncestorNode | null;
  generation: number;
}

export function buildAncestorTree(
  focusMemberId: string,
  allMembers: FamilyMember[],
  allRelationships: FamilyRelationship[]
): AncestorNode | null {
  const focusMember = allMembers.find(m => m.id === focusMemberId);
  if (!focusMember) return null;

  function buildNodeRecursively(memberId: string, currentGeneration: number, localProcessedIds: Set<string>): AncestorNode | null {
    if (localProcessedIds.has(memberId)) return null;

    const newProcessedIds = new Set(localProcessedIds);
    newProcessedIds.add(memberId);

    const member = allMembers.find(m => m.id === memberId);
    if (!member) return null;

    const parentRelationships = allRelationships.filter(r => {
      return (r.relationship_type === 'parent' && r.person2_id === memberId) ||
             (r.relationship_type === 'child' && r.person1_id === memberId);
    });

    let father: AncestorNode | null = null;
    let mother: AncestorNode | null = null;

    for (const rel of parentRelationships) {
      const parentId = rel.relationship_type === 'parent' ? rel.person1_id : rel.person2_id;
      const parent = allMembers.find(m => m.id === parentId);

      if (!parent) continue;

      if (parent.gender === 'male' && !father) {
        father = buildNodeRecursively(parentId, currentGeneration + 1, newProcessedIds);
      } else if (parent.gender === 'female' && !mother) {
        mother = buildNodeRecursively(parentId, currentGeneration + 1, newProcessedIds);
      } else if (!father && !parent.gender) {
        father = buildNodeRecursively(parentId, currentGeneration + 1, newProcessedIds);
      } else if (!mother && !parent.gender) {
        mother = buildNodeRecursively(parentId, currentGeneration + 1, newProcessedIds);
      }
    }

    return {
      member,
      father,
      mother,
      generation: currentGeneration
    };
  }

  return buildNodeRecursively(focusMemberId, 0, new Set<string>());
}
