# Tyler — CWE-476: NULL Pointer Dereference

Link: <https://cwe.mitre.org/data/definitions/476.html>

## The problem

CWE-476 occurs when code accesses an object before checking whether it is null or missing.
This can crash a request or application and can become an input-driven denial of service.

The OU Campus Map report insert in [supabase.ts](../../apps/api/src/services/supabase.ts)
used a Supabase `.single()` response that could contain `data: null`. The code spread `data`
before confirming that the report row existed.

## How we fixed it

The API now checks the returned data immediately after the database call:

```ts
if (error) throw error;
if (!data) throw new Error('Report insert returned no data');
return { ...data, lat: r.lat, lng: r.lng } as Report;
```

This prevents the null value from being dereferenced and reports the unexpected database
response as an error. The regression test is in
[supabase.service.test.ts](../../apps/api/test/supabase.service.test.ts).

## Example

[`cwe476_example.py`](cwe476_example.py) demonstrates the vulnerable and fixed patterns.

Run it with:

```text
python CWE/tyler/cwe476_example.py
```
