"use client";
import React from "react";
import styles from "./page.module.scss";
import Scene from "./components/Scene";

export default function Home() {
    return (
        <main className={styles.container}>
            <Scene />
        </main>
    );
}
