# Client-only Next.js

## Decision

The inventory app is a client-only Next.js UI. Item data has no server runtime.

## Reason

The accepted requirements exclude a server, an API, and a database. The list has to survive a reload in the same browser, which Local Storage does on its own.

## Rules out

A backend module, server actions that save items, route handlers for item data, an API, a database module, and sync to another browser or device.
