import express from "express";
import { addFood, listFood, removeFood, updateFood } from "../controllers/foodController.js";
import multer from "multer";
import authMiddleware from "../middleware/auth.js";

const foodRouter = express.Router();

// Image Storage Engine

const storage= multer.diskStorage({
    destination:"uploads",
    filename:(req,file,cb)=>{
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "-");
        return cb(null,`${Date.now()}-${safeName}`)
    }
})

const upload= multer({
    storage:storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
            return cb(new Error("Only JPG, PNG and WEBP images are allowed"));
        }

        cb(null, true);
    },
})

foodRouter.post("/add",authMiddleware,upload.single("image"),addFood);
foodRouter.get("/list",listFood);
foodRouter.post("/remove",authMiddleware,removeFood);
foodRouter.post("/update",authMiddleware,upload.single("image"),updateFood);

export default foodRouter;
