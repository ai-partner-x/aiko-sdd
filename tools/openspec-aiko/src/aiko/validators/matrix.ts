/**
 * Matrix Validator: 按 change-type 校验制品集合是否符合 19×5 矩阵。
 *
 * @compat OpenSpec 1.3.x
 *
 * 校验逻辑详见 src/aiko/matrix-validator.ts:validateMatrixCompliance。
 * 本文件仅做 AikoValidator 接口适配,把现有函数包装成 registry 可用的形式。
 */

import { validateMatrixCompliance } from '../matrix-validator.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

export const matrixValidator: AikoValidator = {
  id: 'matrix',
  description:
    '按 change-type(xs/s/tech/m/l)校验 19×5 制品矩阵: required 必填、skip 不应存在、conditional 提示。',
  run({ changeDir, metadata, projectRoot }: ValidatorContext) {
    return validateMatrixCompliance(
      changeDir,
      metadata['change-type'],
      metadata.schema,
      projectRoot
    );
  },
};
