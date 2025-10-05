import { FamilyMember, FamilyRelationship } from '../lib/supabase';

export interface TreeNode {
  member: FamilyMember;
  children: TreeNode[];
  level: number;
  spouse?: FamilyMember;
}

export interface FocusedTreeStructure {
  focusedMember: FamilyMember;
  siblings: FamilyMember[];
  father?: FamilyMember;
  mother?: FamilyMember;
  fatherTree?: TreeNode;
  motherTree?: TreeNode;
  descendantsTree: TreeNode[];
}

export function buildFocusedTree(
  members: FamilyMember[],
  relationships: FamilyRelationship[],
  focusedMemberId?: string
): TreeNode[] {
  const memberMap = new Map(members.map(m => [m.id, m]));
  const childrenByParent = new Map<string, string[]>();
  const parentsByChild = new Map<string, string[]>();
  const nodeCache = new Map<string, TreeNode>();

  relationships.forEach(rel => {
    if (rel.relationship_type === 'parent') {
      if (!childrenByParent.has(rel.person1_id)) {
        childrenByParent.set(rel.person1_id, []);
      }
      childrenByParent.get(rel.person1_id)!.push(rel.person2_id);

      if (!parentsByChild.has(rel.person2_id)) {
        parentsByChild.set(rel.person2_id, []);
      }
      parentsByChild.get(rel.person2_id)!.push(rel.person1_id);
    } else if (rel.relationship_type === 'child') {
      if (!childrenByParent.has(rel.person2_id)) {
        childrenByParent.set(rel.person2_id, []);
      }
      childrenByParent.get(rel.person2_id)!.push(rel.person1_id);

      if (!parentsByChild.has(rel.person1_id)) {
        parentsByChild.set(rel.person1_id, []);
      }
      parentsByChild.get(rel.person1_id)!.push(rel.person2_id);
    }
  });

  const findSpouse = (memberId: string): FamilyMember | undefined => {
    const myChildren = childrenByParent.get(memberId) || [];
    if (myChildren.length === 0) return undefined;

    for (const [otherParentId, theirChildren] of childrenByParent.entries()) {
      if (otherParentId === memberId) continue;

      const commonChildren = myChildren.filter(child => theirChildren.includes(child));
      if (commonChildren.length > 0) {
        return memberMap.get(otherParentId);
      }
    }
    return undefined;
  };

  const getUniqueChildren = (member1Id: string, member2Id?: string): string[] => {
    const children1 = childrenByParent.get(member1Id) || [];
    if (!member2Id) return children1;

    const children2 = childrenByParent.get(member2Id) || [];
    const commonChildren = children1.filter(c => children2.includes(c));

    return commonChildren.length > 0 ? commonChildren : children1;
  };

  const getAllAncestors = (memberId: string): string[] => {
    const ancestors = new Set<string>();
    const queue = [memberId];
    const visited = new Set<string>();

    while (queue.length > 0) {
      const currentId = queue.shift()!;
      if (visited.has(currentId)) continue;
      visited.add(currentId);

      const parents = parentsByChild.get(currentId) || [];
      parents.forEach(parentId => {
        ancestors.add(parentId);
        queue.push(parentId);
      });
    }

    return Array.from(ancestors);
  };

  const getSiblings = (memberId: string): string[] => {
    const siblings = new Set<string>();
    const parents = parentsByChild.get(memberId) || [];

    parents.forEach(parentId => {
      const children = childrenByParent.get(parentId) || [];
      children.forEach(childId => {
        if (childId !== memberId) {
          siblings.add(childId);
        }
      });
    });

    return Array.from(siblings);
  };

  const getRelevantMembers = (focusedId: string): Set<string> => {
    const relevant = new Set<string>();
    relevant.add(focusedId);

    const ancestors = getAllAncestors(focusedId);
    ancestors.forEach(id => relevant.add(id));

    const siblings = getSiblings(focusedId);
    siblings.forEach(id => relevant.add(id));

    const getAllDescendants = (memberId: string) => {
      const descendants = new Set<string>();
      const queue = [memberId];
      const visited = new Set<string>();

      while (queue.length > 0) {
        const currentId = queue.shift()!;
        if (visited.has(currentId)) continue;
        visited.add(currentId);

        const children = childrenByParent.get(currentId) || [];
        children.forEach(childId => {
          descendants.add(childId);
          queue.push(childId);
        });
      }

      return descendants;
    };

    const focusedDescendants = getAllDescendants(focusedId);
    focusedDescendants.forEach(id => relevant.add(id));

    siblings.forEach(siblingId => {
      const siblingDescendants = getAllDescendants(siblingId);
      siblingDescendants.forEach(id => relevant.add(id));
    });

    const spousesSet = new Set<string>();
    relevant.forEach(memberId => {
      const spouse = findSpouse(memberId);
      if (spouse) {
        spousesSet.add(spouse.id);
      }
    });
    spousesSet.forEach(id => relevant.add(id));

    return relevant;
  };

  let relevantMemberIds: Set<string>;
  if (focusedMemberId) {
    relevantMemberIds = getRelevantMembers(focusedMemberId);
  } else {
    relevantMemberIds = new Set(members.map(m => m.id));
  }

  const filteredMembers = members.filter(m => relevantMemberIds.has(m.id));

  const roots = filteredMembers.filter(m =>
    !relationships.some(r =>
      ((r.relationship_type === 'parent' && r.person2_id === m.id) ||
       (r.relationship_type === 'child' && r.person1_id === m.id)) &&
      relevantMemberIds.has(r.relationship_type === 'parent' ? r.person1_id : r.person2_id)
    )
  );

  const buildNode = (memberId: string, level: number, buildingPath: Set<string> = new Set()): TreeNode | null => {
    if (buildingPath.has(memberId)) return null;

    if (nodeCache.has(memberId)) {
      return nodeCache.get(memberId)!;
    }

    const member = memberMap.get(memberId);
    if (!member || !relevantMemberIds.has(memberId)) return null;

    buildingPath.add(memberId);

    const spouse = findSpouse(memberId);
    if (spouse && relevantMemberIds.has(spouse.id)) {
      buildingPath.add(spouse.id);
    }

    const childIds = getUniqueChildren(memberId, spouse?.id)
      .filter(id => relevantMemberIds.has(id));

    const children = childIds
      .map(id => buildNode(id, level + 1, new Set(buildingPath)))
      .filter((n): n is TreeNode => n !== null);

    const node = { member, children, level, spouse };
    nodeCache.set(memberId, node);
    if (spouse) {
      nodeCache.set(spouse.id, node);
    }

    return node;
  };

  const tree = roots
    .map(root => buildNode(root.id, 0))
    .filter((n): n is TreeNode => n !== null);

  return tree;
}

export function buildFocusedTreeWithParents(
  members: FamilyMember[],
  relationships: FamilyRelationship[],
  focusedMemberId: string
): FocusedTreeStructure | null {
  const memberMap = new Map(members.map(m => [m.id, m]));
  const focusedMember = memberMap.get(focusedMemberId);

  if (!focusedMember) return null;

  const childrenByParent = new Map<string, string[]>();
  const parentsByChild = new Map<string, string[]>();

  relationships.forEach(rel => {
    if (rel.relationship_type === 'parent') {
      if (!childrenByParent.has(rel.person1_id)) {
        childrenByParent.set(rel.person1_id, []);
      }
      childrenByParent.get(rel.person1_id)!.push(rel.person2_id);

      if (!parentsByChild.has(rel.person2_id)) {
        parentsByChild.set(rel.person2_id, []);
      }
      parentsByChild.get(rel.person2_id)!.push(rel.person1_id);
    } else if (rel.relationship_type === 'child') {
      if (!childrenByParent.has(rel.person2_id)) {
        childrenByParent.set(rel.person2_id, []);
      }
      childrenByParent.get(rel.person2_id)!.push(rel.person1_id);

      if (!parentsByChild.has(rel.person1_id)) {
        parentsByChild.set(rel.person1_id, []);
      }
      parentsByChild.get(rel.person1_id)!.push(rel.person2_id);
    }
  });

  const findSpouse = (memberId: string): FamilyMember | undefined => {
    const myChildren = childrenByParent.get(memberId) || [];
    if (myChildren.length === 0) return undefined;

    for (const [otherParentId, theirChildren] of childrenByParent.entries()) {
      if (otherParentId === memberId) continue;

      const commonChildren = myChildren.filter(child => theirChildren.includes(child));
      if (commonChildren.length > 0) {
        return memberMap.get(otherParentId);
      }
    }
    return undefined;
  };

  const getUniqueChildren = (member1Id: string, member2Id?: string): string[] => {
    const children1 = childrenByParent.get(member1Id) || [];
    if (!member2Id) return children1;

    const children2 = childrenByParent.get(member2Id) || [];
    const commonChildren = children1.filter(c => children2.includes(c));

    return commonChildren.length > 0 ? commonChildren : children1;
  };

  const buildAncestorTree = (memberId: string, level: number, visited: Set<string> = new Set()): TreeNode | null => {
    if (visited.has(memberId)) return null;

    const member = memberMap.get(memberId);
    if (!member) return null;

    visited.add(memberId);

    const parents = parentsByChild.get(memberId) || [];
    const spouse = findSpouse(memberId);

    if (spouse) {
      visited.add(spouse.id);
    }

    const parentNodes = parents
      .map(parentId => buildAncestorTree(parentId, level + 1, visited))
      .filter((n): n is TreeNode => n !== null);

    return { member, children: parentNodes, level, spouse };
  };

  const buildDescendantTree = (memberId: string, level: number, processed: Set<string> = new Set()): TreeNode | null => {
    if (processed.has(memberId)) return null;

    const member = memberMap.get(memberId);
    if (!member) return null;

    processed.add(memberId);

    const spouse = findSpouse(memberId);
    if (spouse) {
      processed.add(spouse.id);
    }

    const childIds = getUniqueChildren(memberId, spouse?.id);
    const children = childIds
      .map(id => buildDescendantTree(id, level + 1, processed))
      .filter((n): n is TreeNode => n !== null);

    return { member, children, level, spouse };
  };

  const parents = parentsByChild.get(focusedMemberId) || [];
  const parentMembers = parents.map(id => memberMap.get(id)).filter((m): m is FamilyMember => !!m);

  let father: FamilyMember | undefined;
  let mother: FamilyMember | undefined;

  if (parentMembers.length > 0) {
    if (parentMembers[0].gender === 'male') {
      father = parentMembers[0];
      mother = parentMembers.find(p => p.id !== father!.id);
    } else if (parentMembers[0].gender === 'female') {
      mother = parentMembers[0];
      father = parentMembers.find(p => p.id !== mother!.id);
    } else {
      father = parentMembers[0];
      mother = parentMembers.find(p => p.id !== father!.id);
    }
  }

  const siblings = new Set<string>();
  parents.forEach(parentId => {
    const children = childrenByParent.get(parentId) || [];
    children.forEach(childId => {
      if (childId !== focusedMemberId) {
        siblings.add(childId);
      }
    });
  });

  const siblingMembers = Array.from(siblings)
    .map(id => memberMap.get(id))
    .filter((m): m is FamilyMember => !!m);

  const fatherTree = father ? buildAncestorTree(father.id, 0, new Set([focusedMemberId])) : undefined;
  const motherTree = mother ? buildAncestorTree(mother.id, 0, new Set([focusedMemberId])) : undefined;

  const descendantNode = buildDescendantTree(focusedMemberId, 0);
  const descendantsTree = descendantNode ? [descendantNode] : [];

  return {
    focusedMember,
    siblings: siblingMembers,
    father,
    mother,
    fatherTree,
    motherTree,
    descendantsTree
  };
}

export function getUniqueFamilyBranches(members: FamilyMember[]): string[] {
  const lastNames = new Set<string>();
  members.forEach(member => {
    if (member.last_name) {
      lastNames.add(member.last_name);
    }
  });
  return Array.from(lastNames).sort();
}

export function getMembersByLastName(members: FamilyMember[], lastName: string): FamilyMember[] {
  return members.filter(m => m.last_name.toLowerCase() === lastName.toLowerCase());
}

export function buildAncestorTreeFromFocused(
  members: FamilyMember[],
  relationships: FamilyRelationship[],
  focusedMemberId: string
): TreeNode | null {
  const memberMap = new Map(members.map(m => [m.id, m]));
  const focusedMember = memberMap.get(focusedMemberId);

  if (!focusedMember) return null;

  const parentsByChild = new Map<string, string[]>();

  relationships.forEach(rel => {
    if (rel.relationship_type === 'parent') {
      if (!parentsByChild.has(rel.person2_id)) {
        parentsByChild.set(rel.person2_id, []);
      }
      parentsByChild.get(rel.person2_id)!.push(rel.person1_id);
    } else if (rel.relationship_type === 'child') {
      if (!parentsByChild.has(rel.person1_id)) {
        parentsByChild.set(rel.person1_id, []);
      }
      parentsByChild.get(rel.person1_id)!.push(rel.person2_id);
    }
  });

  const visited = new Set<string>();

  const buildAncestorNode = (memberId: string, childId: string, level: number): TreeNode | null => {
    if (visited.has(memberId)) return null;

    const member = memberMap.get(memberId);
    if (!member) return null;

    visited.add(memberId);

    const parents = parentsByChild.get(memberId) || [];
    const children = parents
      .map(parentId => buildAncestorNode(parentId, memberId, level + 1))
      .filter((n): n is TreeNode => n !== null);

    return { member, children, level, spouse: undefined };
  };

  const rootParents = parentsByChild.get(focusedMemberId) || [];
  const uniqueParents = [...new Set(rootParents)];

  return {
    member: focusedMember,
    children: uniqueParents
      .map(parentId => buildAncestorNode(parentId, focusedMemberId, 1))
      .filter((n): n is TreeNode => n !== null),
    level: 0,
    spouse: undefined
  };
}
