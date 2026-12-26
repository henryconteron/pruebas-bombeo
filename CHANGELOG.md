# Cambios

Lo más reciente va primero. En negrita, lo que puede cambiar un resultado anterior.

## 2026-12-25

- Inicio con cuatro fichas (el bombeo, las medidas, el acuífero y la recta), cada una con un dibujo que sale de los datos. Las secciones completas siguen el mismo orden y color.
- Informe con lo que haya, incluso un solo dato, en PDF o texto.
- La página abre vacía. Los datos de prueba publicados se abren con «Abrir un ejemplo» y quedan marcados como ejemplo.
- Cuando los datos no bastan para distinguir el tipo de acuífero, se muestra también la transmisividad del tipo confinado.
- La transmisividad se describe con las clases de Krásný (1993).
- El cálculo no cambia. Los enlaces, los datos guardados y las direcciones anteriores siguen abriendo.

## 2026-12-21

- **Un archivo con coma y espacio (`0.5, 0.10`) perdía las filas con tiempo decimal.** Si analizaste datos así, vuelve a cargarlos.
- `0,5,1,2` ya no se toma como tiempo 0 y descenso 5: se salta. Los tiempos como `1.200` que rompen la serie se saltan con un aviso.
- El aviso dice qué filas no se entendieron.
- Usa `geo-nucleo` 0.2.0 para lo común con las otras herramientas.
- El AICc cuenta la varianza de los residuos como parámetro. **Las diferencias entre modelos cambian un poco**; en el ejemplo de Fetter ya no favorecen a Hantush.
- Cooper-Jacob y recuperación rechazan pendientes no positivas.
- El estado que llega por enlace se valida y se escapa.
- Vista en celular sin desbordes.
- Política de seguridad de contenido en la página y pruebas automáticas en cada cambio.
