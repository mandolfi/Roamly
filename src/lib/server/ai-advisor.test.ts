import { describe, expect, it } from "vitest";
import {
  buildAdvisorSystemPrompt,
  deterministicFallbackReply,
  getAdvisorConfig,
  parseAdvisorContext,
} from "./ai-advisor";

describe("advisor fallback", () => {
  it("explains structured data and labels estimates and assumptions", () => {
    const reply = deterministicFallbackReply({
      message: "Which window is best?",
      context: {
        locale: "en",
        profile: { homeCity: "Munich", adults: 2, children: 2, annualBudgetEur: 7000 },
        opportunities: [
          {
            title: "August break",
            startDate: "2027-08-14",
            endDate: "2027-08-23",
            calendarDays: 10,
            estimatedCostEur: 3000,
            leaveDaysTotal: 8,
          },
        ],
        plan: { mode: "balanced", selectedTitles: ["August break"], totalCalendarDays: 10, totalEstimatedCostEur: 3000 },
      },
    });
    expect(reply).toContain("deterministic summary");
    expect(reply).toContain("August break");
    expect(reply).toContain("2027-08-14");
    expect(reply).toContain("Assumptions:");
    expect(reply).toContain("not live prices");
  });

  it("asks for data instead of inventing an answer when context is empty", () => {
    const reply = deterministicFallbackReply({ message: "Plan my year", context: { locale: "it" } });
    expect(reply).toContain("non è configurato");
    expect(reply).toContain("My Year");
  });
});

describe("advisor prompt and config", () => {
  it("system prompt carries the booking/estimate guardrails", () => {
    const prompt = buildAdvisorSystemPrompt({ locale: "de", profile: { adults: 2 } });
    expect(prompt).toContain("German");
    expect(prompt).toContain("cannot book, pay, cancel or modify");
    expect(prompt).toContain("Never invent prices");
    expect(prompt).toContain("explicit confirmation");
  });

  it("config is null until provider, key and model are all set", () => {
    expect(getAdvisorConfig({} as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(getAdvisorConfig({ AI_PROVIDER: "openai-compatible" } as unknown as NodeJS.ProcessEnv)).toBeNull();
    const config = getAdvisorConfig({
      AI_PROVIDER: "anthropic",
      AI_API_KEY: "test-key",
      AI_MODEL: "test-model",
    } as unknown as NodeJS.ProcessEnv);
    expect(config?.provider).toBe("anthropic");
    expect(config?.baseUrl).toBe("https://api.anthropic.com");
  });

  it("context parsing drops unknown fields and bounds lists", () => {
    const context = parseAdvisorContext({
      locale: "xx",
      profile: { adults: 2, evil: "drop me", interests: ["sea", 42] },
      opportunities: [{ title: "Trip", startDate: "not-a-date" }, { noTitle: true }],
    });
    expect(context.locale).toBe("en");
    expect(context.profile?.adults).toBe(2);
    expect(context.profile?.interests).toBeUndefined();
    expect(context.opportunities).toHaveLength(1);
    expect(context.opportunities?.[0].startDate).toBeUndefined();
  });
});
