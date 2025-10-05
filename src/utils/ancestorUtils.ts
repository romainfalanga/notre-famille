import { FamilyMember, FamilyRelationship } from '../lib/supabase';

export interface AncestorFamilyName {
  familyName: string;
  generation: number;
  members: FamilyMember[];
}

export function getAncestorFamilyNames(
  memberId: string,
  members: FamilyMember[],
  relationships: FamilyRelationship[]
): AncestorFamilyName[] {
  const member = members.find(m => m.id === memberId);
  if (!member) return [];

  const visited = new Set<string>();
  const familyNamesMap = new Map<string, { generation: number; members: FamilyMember[] }>();

  const primaryFamilyName = member.last_name;

  function traverseAncestors(currentId: string, generation: number) {
    if (visited.has(currentId)) return;
    visited.add(currentId);

    const parentRelationships = relationships.filter(
      r => (r.relationship_type === 'parent' && r.person2_id === currentId) ||
           (r.relationship_type === 'child' && r.person1_id === currentId)
    );

    for (const rel of parentRelationships) {
      const parentId = rel.relationship_type === 'parent' ? rel.person1_id : rel.person2_id;
      const parent = members.find(m => m.id === parentId);
      if (!parent) continue;

      const familyName = parent.last_name;

      if (familyName !== primaryFamilyName) {
        if (!familyNamesMap.has(familyName)) {
          familyNamesMap.set(familyName, { generation, members: [] });
        }

        const existing = familyNamesMap.get(familyName)!;
        if (!existing.members.find(m => m.id === parent.id)) {
          existing.members.push(parent);
        }

        if (generation < existing.generation) {
          existing.generation = generation;
        }
      }

      traverseAncestors(parent.id, generation + 1);
    }
  }

  traverseAncestors(memberId, 1);

  const result: AncestorFamilyName[] = Array.from(familyNamesMap.entries()).map(
    ([familyName, data]) => ({
      familyName,
      generation: data.generation,
      members: data.members,
    })
  );

  result.sort((a, b) => a.generation - b.generation);

  return result;
}
