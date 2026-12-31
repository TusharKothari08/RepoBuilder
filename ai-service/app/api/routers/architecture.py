"""Architecture & Codebase Component Dependency Graph Router."""
from fastapi import APIRouter, HTTPException
import re
from typing import Dict, List, Set

from app.vectorstore.store import PersistentVectorStore
from app.models.schemas import ArchitectureResponse, ArchitectureNode, ArchitectureEdge

router = APIRouter(prefix="/api/architecture", tags=["architecture"])

def classify_module_type(file_path: str) -> str:
    lp = file_path.lower()
    if any(k in lp for k in ["controller", "router", "endpoint", "api"]):
        return "controller"
    if any(k in lp for k in ["service", "payment", "auth", "business"]):
        return "service"
    if any(k in lp for k in ["model", "schema", "entity"]):
        return "model"
    if any(k in lp for k in ["config", "setting", "env"]):
        return "config"
    if any(k in lp for k in ["util", "helper", "common", "error"]):
        return "util"
    return "module"

def extract_imports_from_code(content: str) -> List[str]:
    """Extract imported module names from code content."""
    imports = []
    # Python: import x.y / from x.y import z
    for match in re.finditer(r"(?:from\s+([\w\.]+)\s+import|import\s+([\w\.]+))", content):
        mod = match.group(1) or match.group(2)
        if mod:
            parts = [p for p in mod.split(".") if p]
            if parts:
                imports.append(parts[-1])
                if len(parts) > 1:
                    imports.append(parts[0])
    # JS/TS: import ... from 'x' / require('x')
    for match in re.finditer(r"(?:from\s+['\"]([^'\"]+)['\"]|require\(['\"]([^'\"]+)['\"]\))", content):
        mod = match.group(1) or match.group(2)
        if mod:
            cleaned = mod.split("/")[-1].replace(".js", "").replace(".ts", "")
            imports.append(cleaned)
    return list(set(imports))

@router.get("/{repo_id:path}", response_model=ArchitectureResponse)
def get_codebase_architecture(repo_id: str):
    """
    Analyzes all indexed chunks of the repository to generate an interactive
    architectural dependency graph, module metrics, and coupling indicators.
    """
    store = PersistentVectorStore.get_instance()
    repo_data = store.get_repository_data(repo_id)
    if not repo_data or "chunks" not in repo_data:
        raise HTTPException(status_code=404, detail=f"Repository '{repo_id}' not found or not indexed.")

    chunks = repo_data["chunks"]
    file_chunks_map: Dict[str, List[dict]] = {}
    for c in chunks:
        fp = c.get("file_path", "unknown")
        if fp not in file_chunks_map:
            file_chunks_map[fp] = []
        file_chunks_map[fp].append(c)

    nodes: List[ArchitectureNode] = []
    edges: List[ArchitectureEdge] = []
    all_file_keys = {fp.split("/")[-1].split(".")[0]: fp for fp in file_chunks_map.keys()}
    file_to_id = {fp: f"node_{i+1}" for i, fp in enumerate(file_chunks_map.keys())}

    clusters: Dict[str, List[str]] = {
        "API & Controllers": [],
        "Domain Services": [],
        "Data Models": [],
        "Configuration": [],
        "Infrastructure & Utilities": []
    }

    dep_counts: Dict[str, int] = {nid: 0 for nid in file_to_id.values()}
    dependent_counts: Dict[str, int] = {nid: 0 for nid in file_to_id.values()}

    for fp, c_list in file_chunks_map.items():
        node_id = file_to_id[fp]
        mod_type = classify_module_type(fp)
        
        # Aggregate lines and functions
        total_loc = max(c.get("end_line", 1) for c in c_list)
        functions = []
        for c in c_list:
            if c.get("structural_type") in ("function", "class") and c.get("name"):
                functions.append(c["name"])

        # Categorize into cluster
        if mod_type == "controller":
            clusters["API & Controllers"].append(node_id)
        elif mod_type == "service":
            clusters["Domain Services"].append(node_id)
        elif mod_type == "model":
            clusters["Data Models"].append(node_id)
        elif mod_type == "config":
            clusters["Configuration"].append(node_id)
        else:
            clusters["Infrastructure & Utilities"].append(node_id)

        # Detect imports
        all_code = "\n".join(c.get("content", "") for c in c_list)
        detected_imports = extract_imports_from_code(all_code)

        for imp in detected_imports:
            # Check if imported target is one of our repo files
            for short_name, target_fp in all_file_keys.items():
                if imp == short_name and target_fp != fp:
                    target_id = file_to_id[target_fp]
                    edges.append(ArchitectureEdge(
                        source=node_id,
                        target=target_id,
                        relationship="calls"
                    ))
                    dep_counts[node_id] = dep_counts.get(node_id, 0) + 1
                    dependent_counts[target_id] = dependent_counts.get(target_id, 0) + 1

    # Calculate complexity & build nodes
    for fp, c_list in file_chunks_map.items():
        node_id = file_to_id[fp]
        total_loc = max(c.get("end_line", 1) for c in c_list)
        functions = [c["name"] for c in c_list if c.get("name")]
        
        # Complexity heuristic based on LOC and function count
        if total_loc > 250 or len(functions) > 6:
            rating = "C"
        elif total_loc > 100 or len(functions) > 3:
            rating = "B"
        else:
            rating = "A"

        nodes.append(ArchitectureNode(
            id=node_id,
            label=fp.split("/")[-1],
            type=classify_module_type(fp),
            file_path=fp,
            lines_of_code=total_loc,
            functions=list(set(functions)),
            dependencies_count=dep_counts.get(node_id, 0),
            dependents_count=dependent_counts.get(node_id, 0),
            complexity_rating=rating
        ))

    # Real circular dependency detection via DFS
    adjacency: Dict[str, Set[str]] = {nid: set() for nid in file_to_id.values()}
    for edge in edges:
        adjacency.setdefault(edge.source, set()).add(edge.target)

    # Color states: 0 = unvisited, 1 = visiting, 2 = visited
    state: Dict[str, int] = {nid: 0 for nid in adjacency}
    cycle_nodes: Set[str] = set()

    def dfs(node: str, stack: List[str]):
        state[node] = 1
        stack.append(node)
        for nxt in adjacency.get(node, ()):
            if state.get(nxt, 0) == 1:
                cycle_start = stack.index(nxt)
                cycle_nodes.update(stack[cycle_start:])
            elif state.get(nxt, 0) == 0:
                dfs(nxt, stack)
        stack.pop()
        state[node] = 2

    for nid in adjacency:
        if state[nid] == 0:
            dfs(nid, [])

    # Count distinct strongly-connected circular links
    circular_count = sum(
        1 for edge in edges if edge.source in cycle_nodes and edge.target in cycle_nodes
    )

    # Metric calculations
    total_mods = len(nodes)
    total_edges = len(edges)
    modularity = min(100.0, max(20.0, 100.0 - (total_edges * 4.5) - (circular_count * 5.0)))
    coupling = round(min(1.0, total_edges / max(1, total_mods * 1.5)), 2)
    cohesion = round(max(0.5, 1.0 - (coupling * 0.3)), 2)

    return ArchitectureResponse(
        repo_id=repo_id,
        total_modules=total_mods,
        total_dependencies=total_edges,
        circular_dependencies=circular_count,
        modularity_score=round(modularity, 1),
        coupling_index=coupling,
        cohesion_index=cohesion,
        nodes=nodes,
        edges=edges,
        clusters=clusters
    )
