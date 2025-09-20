"use client";

import React from "react";
import { Canvas } from "@react-three/fiber";
import styles from "../page.module.scss";
import useWindow from "../utils/useWindow";
import HalftoneMesh from "./HalftoneMaterial";

export default function Scene({
    src = "/water.webm",
    spacing = 12,
    maxInfluence = 450,
}: {
    src?: string;
    spacing?: number;
    maxInfluence?: number;
}) {
    const { width, height } = useWindow();

    if (!width || !height) {
        return <div className={styles.header}>Loading...</div>;
    }

    return (
        <div className={styles.header}>
            <Canvas
                orthographic
                dpr={Math.min(2, window.devicePixelRatio || 1)}
                style={{ width: "100%", height: "100%" }}>
                <HalftoneMesh
                    src={src}
                    spacing={spacing}
                    maxInfluence={maxInfluence}
                />
            </Canvas>
        </div>
    );
}
