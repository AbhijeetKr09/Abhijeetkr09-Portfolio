---
title: Catch the failing machine
description: Four machines run, one starts to fail. See if you can spot it before a small detector does.
date: 2026-12-22
demo: machines
---

Stop a machine too late and it breaks. Stop a healthy one and you lose a day's work for nothing. Predictive maintenance is the job of telling the two apart early, and it is the field I work in at RotoAI.

## Why the noisy one fools people

One of the four machines is always rough. It looks alarming, and it is perfectly healthy. If you compare the machines with each other, it is the obvious suspect every time.

The detector never makes that comparison. It spends the first three seconds learning what normal looks like for each machine on its own, and after that it only asks one question: is this machine still behaving like itself?

## How it decides

Ten times a second, it measures how much each signal jumps from one sample to the next. A growing fault adds fast vibration, so the jumps get bigger long before the shape of the wave looks wrong to the eye.

One odd reading is not enough to raise an alarm. The detector waits for four in a row that are far from normal. That costs it a fraction of a second and saves a lot of false alarms.

## How good is it?

I ran 1,000 simulated rounds. It picked the right machine in 98.7% of them, and usually needed about 2.4 seconds after the fault began. It still gets some wrong, and when that happens in your round the page tells you.

Real machines are harder. They change speed, warm up and wear in, so what counts as normal moves too.
