# 자동입력용 자료 형식 (field-capture v1)

현장입력 앱이 만들고, 중계 PC가 읽어 ERP 화면에 마우스·키보드로 입력하기 위한 JSON입니다.
이 JSON은 휴대폰 밖으로 나갈 때 항상 암호화됩니다. 중계 PC에서 `relay.ps1 receive`로 확인하고 받은 뒤 `relay.ps1 show <묶음번호>`로 읽습니다. 자세한 내용은 [SECURITY.md](SECURITY.md)에 있습니다.

## 구조

자료 하나에 묶음(`batch`) 하나가 들어 있고, 묶음은 문서(`docs`) 여러 개로 나뉩니다.
**문서 하나가 ERP에서 "신규 → 입력 → 저장" 한 번**입니다. 머리 칸(일자, 거래처 등)이 같은 자료끼리 묶여 있습니다.

```json
{
  "format": "field-capture", "version": 1,
  "batch": "K7Q2A-261224-B01", "createdAt": "2026-12-24T01:10:00.000Z",
  "docs": [{
    "docId": "K7Q2A-261224-B01-1",
    "task": "matin", "taskName": "자재입고", "screen": "",
    "head": [
      { "label": "입고일", "field": "date", "type": "date", "value": "2026-12-24" },
      { "label": "거래처", "field": "partner", "type": "lookup", "value": "샘플금속" }
    ],
    "columns": [
      { "label": "자재명", "field": "name", "type": "text", "role": "check" },
      { "label": "자재번호", "field": "code", "type": "lookup", "role": "input" },
      { "label": "수량", "field": "qty", "type": "number", "role": "input" },
      { "label": "비고", "field": "memo", "type": "text", "role": "input" }
    ],
    "rows": [["알루미늄 판재", "RM-001", 200, "[K7Q2A-261224-B01-1]"]],
    "sources": [["K7Q2A-261224-001"]],
    "codes": { "partner": { "샘플금속": "C0012" } },
    "check": { "rows": 1, "qty": 200, "bad": 0 },
    "by": { "device": "K7Q2A", "name": "홍길동" },
    "captured": { "from": "2026-12-24T01:02:00.000Z", "to": "2026-12-24T01:05:00.000Z" }
  }]
}
```

| 항목 | 뜻 |
|---|---|
| `docId` | 모든 기기를 통틀어 하나뿐인 전송번호. 비고 칸에도 `[docId]`로 들어갑니다. |
| `screen` | 열어야 할 ERP 화면 이름. 앱의 "열 순서" 화면에서 적습니다. |
| `head` | 화면 위쪽에 한 번 넣는 칸. 넣는 순서대로입니다. |
| `columns`, `rows` | 표의 열과 줄. 열 순서와 값 순서가 같습니다. |
| `role` | `input` 입력한다 / `check` 입력하지 않고 ERP가 채운 값과 같은지 비교만 한다 |
| `type` | `date` 항상 YYYY-MM-DD / `number` 숫자 / `lookup` ERP에서 검색해 고르는 값 / `text` 글자 / `fixed` 늘 같은 값 / `skip` 건너뛰는 열 |
| `codes` | `lookup` 값에 ERP 번호가 있으면 여기 있습니다. 이름보다 번호로 찾는 편이 정확합니다. |
| `sources` | 각 줄을 이룬 수집번호. 합쳐진 줄은 여러 개입니다. |
| `check` | 줄 수와 수량 합계. 저장하기 전에 화면 합계와 비교합니다. |

값에는 탭, 줄바꿈, 보이지 않는 글자가 없습니다. 품목 미확인, 수량 없음, LOT 없음 같은 문제가 남은 자료는 이 파일에 들어가지 않습니다.

## 중계 프로그램이 지켜야 할 것

1. **같은 `docId`나 `sources` 번호를 두 번 입력하지 않는다.** 처리한 번호를 PC에 기록해 둡니다.
2. **저장을 누르기 직전과 직후를 기록한다.** 저장 도중 멈췄다면 바로 다시 넣지 말고, 먼저 ERP에서 비고의 `docId`를 조회해 이미 들어갔는지 확인합니다.
3. **한글은 키보드로 치지 않고 클립보드로 붙여넣는다.** 한/영 상태에 따라 글자가 깨집니다. 표는 줄마다 치는 것보다 한 번에 붙여넣는 편이 빠르고 안전합니다.
4. **저장 전에 화면을 다시 읽어 비교한다.** `check` 열의 값, 줄 수, 수량 합계가 다르면 저장하지 않고 "확인 필요"로 남깁니다.
5. **예상하지 못한 창이 뜨면 멈춘다.** 확인을 눌러 넘기지 말고 화면을 캡처해 사람에게 알립니다.
6. **`lookup` 검색 결과가 하나가 아니면 고르지 않는다.** "확인 필요"로 남깁니다.

## 앱으로 돌려주는 결과

```json
{ "docId": "K7Q2A-261224-B01-1", "status": "done", "erpNo": "ERP가 붙인 번호", "message": "", "at": "2026-12-24T01:20:00.000Z" }
```

`status`: `queued` 받음 / `working` 입력 중 / `done` 저장 확인 / `check` 사람이 확인해야 함 / `failed` 입력하지 못함(ERP에 들어가지 않은 것이 확실할 때만)
