import json
import statistics
import sys
from collections import Counter
from pathlib import Path


def evolution(reference, candidate):
    return (candidate - reference) / reference * 100 if reference else None


def main():
    if len(sys.argv) != 4:
        raise SystemExit("usage: paired_analysis.py RESULTS_REEVALUATED_JSON MANUAL_REVIEW_JSON OUTPUT_JSON")
    document = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    review = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
    output = Path(sys.argv[3])
    records = document["records"]
    decisions = review["decisions"]

    def status(record):
        decision = decisions.get(str(record["callIndex"]))
        value = decision["status"] if decision else review["defaultStatus"]
        if value == "PASS" and not record["quality"]["automatedPass"]:
            raise RuntimeError(f"Manual PASS lacks automated evidence for call {record['callIndex']}")
        if value == "NOT_EVALUABLE" and not record.get("error"):
            raise RuntimeError(f"NOT_EVALUABLE lacks an execution error for call {record['callIndex']}")
        return value

    profiles = {}
    for profile in ["A", "B"]:
        selected = [record for record in records if record["profile"] == profile]
        http200 = [record for record in selected if record["httpStatus"] == 200]
        final_passes = sum(status(record) == "PASS" for record in selected)
        profiles[profile] = {
            "calls": len(selected),
            "http200": len(http200),
            "timeouts": sum((record.get("error") or {}).get("code") == "AI_PROVIDER_TIMEOUT" for record in selected),
            "automatedPasses": sum(record["quality"]["automatedPass"] for record in selected),
            "finalPasses": final_passes,
            "finalPassRateAmongHttp200Percent": final_passes / len(http200) * 100 if http200 else None,
            "medianHttp200LatencyMs": statistics.median(record["latencyMs"] for record in http200) if http200 else None
        }

    grouped = {}
    for record in records:
        grouped.setdefault((record["caseId"], record["pass"]), {})[record["profile"]] = record
    pairs = []
    quality_counts = Counter()
    complete = []
    for (case_id, pass_number), pair in sorted(grouped.items()):
        left = pair.get("A")
        right = pair.get("B")
        if not left or not right:
            raise RuntimeError(f"Incomplete A/B records for {case_id} pass {pass_number}")
        left_status = status(left)
        right_status = status(right)
        if "NOT_EVALUABLE" in {left_status, right_status}:
            classification = "MISSING_EVIDENCE"
        elif left_status == "PASS" and right_status == "PASS":
            classification = "BOTH_PASS"
        elif left_status != "PASS" and right_status == "PASS":
            classification = "B_GAIN"
        elif left_status == "PASS" and right_status != "PASS":
            classification = "B_LOSS"
        else:
            classification = "BOTH_FAIL"
        quality_counts[classification] += 1
        complete_pair = left["httpStatus"] == 200 and right["httpStatus"] == 200
        if complete_pair:
            complete.append((left, right))
        pairs.append({
            "caseId": case_id,
            "pass": pass_number,
            "callA": left["callIndex"],
            "callB": right["callIndex"],
            "statusA": left_status,
            "statusB": right_status,
            "classification": classification,
            "completeHttp200Pair": complete_pair
        })

    metrics = {}
    for key in ["inputTokens", "outputTokens", "totalTokens", "latencyMs"]:
        def value(record):
            return record["latencyMs"] if key == "latencyMs" else record["usage"][key]
        reference = sum(value(left) for left, _right in complete)
        candidate = sum(value(right) for _left, right in complete)
        changes = [evolution(value(left), value(right)) for left, right in complete]
        metrics[key] = {
            "A": reference,
            "B": candidate,
            "pooledEvolutionPercent": evolution(reference, candidate),
            "meanPairEvolutionPercent": statistics.mean(changes),
            "medianPairEvolutionPercent": statistics.median(changes)
        }

    final_passes = sum(status(record) == "PASS" for record in records)
    http200_count = sum(record["httpStatus"] == 200 for record in records)
    result = {
        "sourceRunId": document["summary"]["reevaluation"]["sourceRunId"],
        "newApiCalls": 0,
        "manualReviewedAt": review["reviewedAt"],
        "profiles": profiles,
        "overall": {
            "calls": len(records),
            "http200": http200_count,
            "finalPasses": final_passes,
            "finalPassRatePercent": final_passes / len(records) * 100,
            "finalPassRateAmongHttp200Percent": final_passes / http200_count * 100
        },
        "medianHttp200LatencyEvolutionPercent": evolution(
            profiles["A"]["medianHttp200LatencyMs"],
            profiles["B"]["medianHttp200LatencyMs"]
        ),
        "paired": {
            "completeHttp200Pairs": len(complete),
            "incompletePairs": len(pairs) - len(complete),
            "qualityCounts": dict(sorted(quality_counts.items())),
            "metrics": metrics,
            "pairs": pairs
        },
        "automaticAggregate": document["summary"]["overall"]
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "output": str(output),
        "completePairs": len(complete),
        "qualityCounts": dict(sorted(quality_counts.items())),
        "finalPasses": final_passes,
        "http200": http200_count
    }))


if __name__ == "__main__":
    main()
