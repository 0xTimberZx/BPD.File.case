// GET /ranks (spec 022, Phase 2): the rank-tracker view, rebuilt for any run
// date. The work lives in @brokerforce/ranks, shared with the Telegram
// notifier. Behind requireMember like every data route.
import { Router } from "express";
import { loadRanks, parseRanksParams } from "@brokerforce/ranks";

export const ranksRouter = Router();

ranksRouter.get("/", async (req, res) => {
  res.json(await loadRanks(parseRanksParams(req.query as Record<string, unknown>)));
});
