import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import { Connector, Fork, NestRoot, Tex, TreeNode } from "@repo/calc-view";
import { useI18n } from "../i18n";
import type { Result } from "../model/bayes";
import type { Model, Status } from "../model/types";

const ORDER: Status[] = [
  "sourced",
  "standin",
  "rough",
  "guess",
  "check",
  "needed",
];

/**
 * How the model works, as a schematic in the trees' own style: one box holding all the inputs (not an
 * arrow per input), one arrow into the model (starting probability and evidence, joined by normalise),
 * one arrow out to an output box with the probability of each case. The counts come from the model, so they stay true.
 */
export default function ModelOverview({
  model,
  result,
  scenario,
}: {
  model: Model;
  result?: Result;
  scenario?: ReactNode;
}) {
  const { t, f, ui } = useI18n();
  const o = ui.overview;
  const counts = ORDER.map(
    (s) => [s, model.inputs.filter((i) => i.status === s).length] as const,
  ).filter(([, n]) => n > 0);
  const evidence = model.items.filter(
    (i) => i.set === "A" && i.breakdown,
  ).length;
  const card = { flex: 1 };
  const cases = result
    ? [...model.hypotheses].sort(
        (a, b) => result.posterior[b.id] - result.posterior[a.id],
      )
    : [];
  return (
    <Box>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ mb: 2, maxWidth: 760 }}
      >
        {o.intro}
      </Typography>
      <NestRoot>
        <Box
          sx={{
            maxWidth: 760,
            mx: "auto",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <TreeNode
            value
            title={o.inputs}
            description={o.inputsText(model.inputs.length)}
            body={
              <>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 1 }}
                >
                  {counts.map(([s, n]) => `${n} ${ui.status[s]}`).join(" · ")}
                </Typography>
                {/* A scenario is a set of values for the inputs: pick one here. */}
                {scenario && (
                  <Box
                    sx={{ display: "flex", justifyContent: "center", mt: 1.5 }}
                  >
                    {scenario}
                  </Box>
                )}
              </>
            }
          />
          <Connector />
          <TreeNode
            exit
            title={o.model}
            inside={
              <Fork
                branches={[
                  {
                    node: (
                      <TreeNode
                        value
                        title={o.start}
                        description={o.startText}
                        sx={card}
                      />
                    ),
                  },
                  {
                    node: (
                      <TreeNode
                        value
                        title={o.evidence}
                        description={o.evidenceText(evidence)}
                        sx={card}
                      />
                    ),
                  },
                ]}
                join={
                  <TreeNode
                    arrowsBeside
                    corner={
                      <Box
                        component="span"
                        sx={{ fontSize: "1.1rem", lineHeight: 1 }}
                      >
                        <Tex latex={ui.shareChip} />
                      </Box>
                    }
                    title={o.result}
                    description={o.resultText(model.hypotheses.length)}
                  />
                }
              />
            }
          />
          <Connector />
          <TreeNode
            value
            title={o.output}
            description={o.outputText}
            body={
              result && (
                <Box
                  component="table"
                  sx={{
                    mx: "auto",
                    mt: 1,
                    borderCollapse: "collapse",
                    "& td": { px: 1, py: 0.25, typography: "body2" },
                  }}
                >
                  <tbody>
                    {cases.map((h) => (
                      <tr key={h.id}>
                        <Box component="td" sx={{ textAlign: "left" }}>
                          {t(h.name)}
                        </Box>
                        <Box
                          component="td"
                          sx={{
                            textAlign: "right",
                            fontFamily: "KaTeX_Main, serif",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {f.chance(result.posterior[h.id])}
                        </Box>
                      </tr>
                    ))}
                  </tbody>
                </Box>
              )
            }
          />
        </Box>
      </NestRoot>
    </Box>
  );
}
