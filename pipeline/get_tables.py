"""gNATSGO 属性表：只下载所需列。"""
import sys, io, re; from common import *; import pyarrow.parquet as pq
def table(tn, want):
    it = json.loads(fetch(PC+f"stac/v1/collections/gnatsgo-tables/items/{tn}"))["assets"]["data"]
    cont, path = re.sub("^abfs://", "", it["href"]).split("/", 1); tok = json.loads(fetch(PC+"sas/v1/token/gnatsgo-tables"))["token"]
    base = f"https://{it['table:storage_options']['account_name']}.blob.core.windows.net/{cont}"
    x = fetch(f"{base}?restype=container&comp=list&prefix={path}&{tok}").decode()
    n, size = [(a, int(b)) for a, b in re.findall(r"<Name>([^<]+)</Name>.*?<Content-Length>(\d+)</Content-Length>", x) if a.endswith(".parquet") and int(b)][0]
    def rng(a, b):
        for _ in range(12):
            try:
                d = urllib.request.urlopen(urllib.request.Request(f"{base}/{n}?{tok}", headers={"Range": f"bytes={a}-{b-1}"}), timeout=20).read()
                if len(d) == b-a: return d
            except Exception: time.sleep(.5)
        raise RuntimeError("range")
    L = int.from_bytes(rng(size-8, size)[:4], "little"); buf = bytearray(size); buf[size-8-L:] = rng(size-8-L, size); buf[:4] = b"PAR1"
    md = pq.read_metadata(io.BytesIO(bytes(buf))); todo = []; names = md.schema.names; want = [w for w in want if w in names]
    for r in range(md.num_row_groups):
        for c in range(md.num_columns):
            q = md.row_group(r).column(c)
            if q.path_in_schema in want:
                s = q.dictionary_page_offset or q.data_page_offset; e = s+q.total_compressed_size; todo += [(a, min(a+10**6, e)) for a in range(s, e, 10**6)]
    with ThreadPoolExecutor(8) as ex:
        for (a, b), d in zip(todo, ex.map(lambda t: rng(*t), todo)): buf[a:b] = d
    d = pq.read_table(io.BytesIO(bytes(buf)), columns=want).to_pandas(); d.to_parquet(CACHE/f"{tn}.parquet"); print(tn, len(d), want)
table("component", ["mukey", "cokey", "compname", "comppct_r", "taxorder", "taxsuborder", "taxgrtgroup", "taxsubgrp", "taxpartsize", "compkind", "tfact", "wei"])
table("muaggatt", ["mukey", "musym", "muname", "drclassdcd", "hydgrpdcd", "slopegraddcp", "niccdcd", "iccdcd", "brockdepmin", "wtdepannmin", "flodfreqdcd", "pondfreqprs"])
