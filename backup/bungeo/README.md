# 붕어빵 타이쿤 (백업)

게임 목록에서 내린 붕어빵 타이쿤입니다. 나중에 새 게임을 만들 때 참고하거나 다시 올릴 수 있게 보관합니다.
이 폴더의 파일은 게임에서 불러오지 않습니다.

## 다시 올리는 방법

1. `bungeo.js` 를 `js/games/bungeo.js` 로 옮깁니다. (파일 안의 `../sprites.js`, `../sfx.js` 경로가 그 위치 기준입니다)
2. `js/main.js` 맨 위에 불러오기를 추가합니다.

   ```js
   import { createBungeo } from './games/bungeo.js';
   ```

3. `js/main.js` 의 `GAMES` 목록에 아래 항목을 추가합니다. (점수 단위가 '원')

   ```js
   // 점수 = 번 돈 합계 (원)
   { id: 'bungeo', name: '붕어빵 타이쿤', ready: true, isNew: true, create: createBungeo, size: [1080, 1920], unit: '원',
     help: '빈 틀을 눌러 반죽, 한 번 더 눌러 속!\n노릇해지면 뒤집고, 또 노릇하면 꺼내기\n너무 오래 두면 타요\n\n손님을 눌러 주문대로 팔고\n하루(60초) 매출 목표를 채우세요\n날이 갈수록 손님이 까다로워져요\n장사가 끝나면 임대료! 못 내면 파산' },
   ```

4. `js/sprites.js` 의 `ICONS` 에 게임 목록 아이콘을 추가합니다.

   ```js
   // 붕어빵 타이쿤: 노릇한 붕어빵 한 마리
   bungeo(ctx) {
     px(ctx, PAL.R, 0, 0, 16, 16);
     for (let x = 0; x < 16; x += 4) px(ctx, PAL.W, x, 0, 2, 3); // 차양 줄무늬
     const fish = [
       '....KKKKKK...KK.',
       '..KKYYYYYYKK.KYK',
       '.KYKYOYYOYYYKKYK',
       'KYYYYOYYOYYYYYK.',
       'KYYYYOYYOYYYYYK.',
       '.KYYYYYYYYYYKKYK',
       '..KKYYYYYYKK.KYK',
       '....KKKKKK...KK.',
     ];
     fish.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && px(ctx, PAL[c], x, 5 + y)));
     px(ctx, PAL.N, 0, 14, 16, 2);
   },
   ```

`main.js` 의 점수 단위 처리(`unit: '원'`)와 큰 캔버스 처리 코드는 그대로 남아 있어서 위 세 가지만 되돌리면 됩니다.
