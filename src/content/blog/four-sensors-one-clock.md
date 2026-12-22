---
title: Four sensors, one clock
description: Two sensors watch the same shaft. Read one of them a few milliseconds late and a circle turns into a line.
date: 2026-12-20
demo: clock
---

Put two sensors on a spinning shaft, a quarter turn apart. Plot one against the other and you can see the path its centre takes. Engineers call that picture an orbit, and its shape says a lot about what is wrong with the machine.

## Now read one of them late

Suppose the software reads the first sensor, then the second. The gap might be a few milliseconds, which sounds harmless. Drag the delay up and watch the circle flatten.

The shaft has not changed. Only the reading has. Anyone looking at that orbit would go hunting for a fault that does not exist.

## The faster it spins, the worse it gets

A shaft at 50 turns a second needs 20 milliseconds for one turn, so 5 milliseconds is a quarter of a turn. At that speed, a 5 millisecond delay turns the circle into a straight line. At 10 turns a second the same delay is much easier to miss.

## The fix

Sample every channel on the same clock tick, then do the slow work afterwards. The data acquisition system I built at RotoAI samples four channels at once for this reason: how the sensors move together is part of the measurement.
