# In-browser module operations

## Decision

The frontend `inventory` module exposes `listItems`, `addItem`, and `updateQuantity` as in-browser calls. Inputs, outputs, and errors are the ones in the architecture interfaces.

## Reason

The UI and the stored list live in the same browser. No server is there to receive HTTP.

## Rules out

HTTP routes, paths such as `/api`, and network request and response contracts for these operations.
