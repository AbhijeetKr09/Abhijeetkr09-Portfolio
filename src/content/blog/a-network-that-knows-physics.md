---
title: A network that knows some physics
description: Train a small neural network in your browser, then take away its one law of motion and watch it guess.
date: 2026-12-21
demo: physics
---

The orange dots are the only measurements the network gets. They stop early, which is common in real life: nobody measures everything, all the time. The network has to say what happens next.

## Take the physics away

Untick the box and train it again. The network still fits the dots, often very well. Then the dots end, nothing tells it what to do, and the line wanders off.

With the box ticked, it has to satisfy one more thing. Something that shakes and settles follows a known equation, and the network is marked down wherever its line breaks that rule, including where there are no measurements at all.

## Why this matters for machines

Faults are rare, so there are never enough examples of them. A model that learns only from examples has little to go on. A model that already knows how a shaft should move needs far fewer.

This is the idea behind physics-informed neural networks, or PINNs. The ones I work on at RotoAI are confidential, so this is a small stand-in: one hidden layer of 40 units, written from scratch for this page.

## What it cannot do

The rule has to be right. Give the network the wrong equation and it will be confidently wrong everywhere, dots or no dots. Knowing which physics applies is still the engineer's job.
