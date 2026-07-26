"""Wires the individual nodes into a LangGraph StateGraph.

Pipeline shown in the demo video:

  raw text/doc --> extract_fields --> completeness_check --> risk_classification
                                                             --> duplicate_check
                                                             --> summarize --> END

completeness_check, risk_classification, duplicate_check, and summarize all
read from the same extracted `fields`, so they fan out from a single point
and their results are merged back together before returning to the API layer.
"""
from langgraph.graph import StateGraph, END

from app.agent.nodes import (
    ComplaintState,
    extract_fields_node,
    completeness_check_node,
    risk_classification_node,
    duplicate_check_node,
    summarize_node,
)


def build_graph():
    graph = StateGraph(ComplaintState)

    graph.add_node("extract_fields_step", extract_fields_node)
    graph.add_node("completeness_check_step", completeness_check_node)
    graph.add_node("risk_classification_step", risk_classification_node)
    graph.add_node("duplicate_check_step", duplicate_check_node)
    graph.add_node("summarize_step", summarize_node)

    graph.set_entry_point("extract_fields_step")
    graph.add_edge("extract_fields_step", "completeness_check_step")
    graph.add_edge("completeness_check_step", "risk_classification_step")
    graph.add_edge("risk_classification_step", "duplicate_check_step")
    graph.add_edge("duplicate_check_step", "summarize_step")
    graph.add_edge("summarize_step", END)

    return graph.compile()


_compiled_graph = None


def get_graph():
    global _compiled_graph
    if _compiled_graph is None:
        _compiled_graph = build_graph()
    return _compiled_graph


def run_complaint_pipeline(raw_text: str, db_session=None) -> ComplaintState:
    graph = get_graph()
    result = graph.invoke({"raw_text": raw_text, "db_session": db_session})
    return result
