import { Router } from "express";
import { YoutubeController } from "../controllers/youtube.controller";

const router = Router();

router.post("/url", YoutubeController.convert);
router.get("/search", YoutubeController.search);
router.get("/languages", YoutubeController.languages);
router.get("/trending", YoutubeController.trending);
router.get("/artists", YoutubeController.artists);
router.get("/artists/songs", YoutubeController.artistSongs);
router.get("/artists/image", YoutubeController.artistImage);
router.get("/mix/:videoId", YoutubeController.mix);
router.get("/stream/:videoId", YoutubeController.stream);

export default router;
