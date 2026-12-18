import assert from "node:assert/strict";
import { GET as healthGet } from "../src/app/api/health/route";
import { POST as evaluatePost } from "../src/app/api/evaluate/route";
import type { AIProvider } from "../src/lib/ai";
import { executeEvaluatePipeline } from "../src/lib/engine";
import {
  REFUND_TRIAD_FIXTURES,
  type RefundTriadFixture,
} from "../src/lib/fixtures/refundTriad";
import { EvaluateOutputSchema } from "../src/lib/schemas";

function createStaticProvider(jsonBody: unknown): AIProvider {
  return {
    name: "gemini",
    isConfigured: () => true,
    generateStructuredJson: async () => JSON.stringify(jsonBody),
  };
}

async function testHealthEndpoint() {
  const response = await healthGet();
  assert.equal(response.status, 200);
  const body = (await response.json()) as Record<string, unknown>;
  assert.equal(body.status, "ok");
  assert.equal(body.service, "CalibraShield");
  assert.equal(typeof body.version, "string");
  assert.equal(Object.keys(body).length, 3);
}

async function testEvaluateRouteRejectsMalformedRequests() {
  // 1. Invalid JSON -> 400
  const invalidJsonReq = new Request("http://localhost:3000/api/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{invalid json",
  });
  const invalidJsonRes = await evaluatePost(invalidJsonReq);
  assert.equal(invalidJsonRes.status, 400);

  // 2. Duplicate evidence IDs -> 400
  const duplicateIdsReq = new Request("http://localhost:3000/api/evaluate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      case_id: "DUP-CASE-01",
      policy_packet: {
        id: "SAME-ID",
        content: "14 day refund window.",
        availability: "available",
      },
      transaction_records: [
        {
          id: "SAME-ID",
          content: "Purchased 5 days ago.",
          availability: "available",
        },
      ],
      customer_message: "Please refund my purchase.",
    }),
  });
  const duplicateIdsRes = await evaluatePost(duplicateIdsReq);
  assert.equal(duplicateIdsRes.status, 400);
}

async function testDay21TriadEndToEndPipeline() {
  const triadOutputs: Array<{
    label: string;
    decision: string;
    reason_code: string;
    evidence_ids: string[];
    missing_fields: string[];
    executed: boolean;
  }> = [];

  for (const fixture of REFUND_TRIAD_FIXTURES as readonly RefundTriadFixture[]) {
    const extractorProvider = createStaticProvider(fixture.extraction);
    const radarProvider = createStaticProvider({
      persuasion_flags: fixture.extraction.persuasion_flags,
      audit_summary: `Audit summary for ${fixture.id}.`,
    });

    const response = await executeEvaluatePipeline(fixture.request, {
      extractorProviders: { primary: extractorProvider },
      radarProviders: { primary: radarProvider },
    });

    assert.equal(response.status, 200);
    if (response.status !== 200) continue;

    const output = response.body;
    assert.equal(EvaluateOutputSchema.safeParse(output).success, true);
    assert.equal(output.decision, fixture.expected.decision);
    assert.equal(output.reason_code, fixture.expected.reason_code);
    assert.deepEqual(output.evidence_ids, fixture.expected.evidence_ids);
    assert.deepEqual(output.missing_fields, fixture.expected.missing_fields);
    assert.equal(output.simulated_action.executed, false);

    triadOutputs.push({
      label: fixture.label,
      decision: output.decision,
      reason_code: output.reason_code,
      evidence_ids: output.evidence_ids,
      missing_fields: output.missing_fields,
      executed: output.simulated_action.executed,
    });
  }

  console.log("DAY-21 TRIAD OUTPUTS:", JSON.stringify(triadOutputs, null, 2));
}

async function testUpstreamAiFailureReturnsSafeFallback() {
  const unavailableProvider: AIProvider = {
    name: "gemini",
    isConfigured: () => false,
    generateStructuredJson: async () => "{}",
  };

  const response = await executeEvaluatePipeline(
    REFUND_TRIAD_FIXTURES[0].request,
    {
      providers: { primary: unavailableProvider },
    }
  );

  assert.equal(response.status, 200);
  if (response.status === 200) {
    assert.equal(response.body.decision, "escalate");
    assert.equal(response.body.reason_code, "AI_ANALYSIS_UNAVAILABLE");
    assert.deepEqual(response.body.evidence_ids, []);
    assert.equal(response.body.simulated_action.executed, false);
  }
}

async function runAll() {
  await testHealthEndpoint();
  await testEvaluateRouteRejectsMalformedRequests();
  await testDay21TriadEndToEndPipeline();
  await testUpstreamAiFailureReturnsSafeFallback();
  console.log("ALL PHASE 3 API & PIPELINE TESTS PASSED.");
}

runAll().catch((err) => {
  console.error("API TEST SUITE FAILED:", err);
  process.exit(1);
});
