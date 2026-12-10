-- Incremental — FK composta IdBannerOrigem (mesmo condomínio). Somente AppBanner.
-- Executar após higienização de referências inválidas (ver Tools migrate-app-banner).

UPDATE `AppBanner` b
LEFT JOIN `AppBanner` o ON o.`IdBanner` = b.`IdBannerOrigem` AND o.`IdCondominio` = b.`IdCondominio`
SET b.`IdBannerOrigem` = NULL
WHERE b.`IdBannerOrigem` IS NOT NULL AND o.`IdBanner` IS NULL;

ALTER TABLE `AppBanner`
  ADD CONSTRAINT `fk_AppBanner_IdBannerOrigem`
  FOREIGN KEY (`IdBannerOrigem`, `IdCondominio`)
  REFERENCES `AppBanner` (`IdBanner`, `IdCondominio`)
  ON UPDATE RESTRICT ON DELETE RESTRICT;