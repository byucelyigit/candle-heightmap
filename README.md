# Candle Height Map Comparator

Browser application: https://byucelyigit.github.io/candle-heightmap/

Candle is a widely used CNC control application. It includes a powerful height mapping tool that compensates for variations in surface height during operations such as PCB milling. The video below shows an example of how to use this tool.

The tool builds a height map by probing points across the workpiece surface. Depending on the precision required, it can be useful to run two or more scans and compare the resulting maps to check whether the measurements are repeatable. Differences can arise for several reasons, including a loose screw, a faulty probe, or a probe tip that indents or shifts the workpiece during measurement.

Before choosing a height map for machining, check that the differences between scans are within an acceptable tolerance for the job. This helps ensure consistent machining quality.

This browser-based application compares two Candle height maps and visualizes the differences, so you can see where the scans agree and which points fall outside your chosen tolerance.

Compare two Candle `.map` files at matching XY coordinates. The app supports classic and v3 Candle files, raw and offset-adjusted Z differences, tolerance checks and CSV export. Scan files are processed in your browser.

Use **TR / EN** to switch languages. The app remembers your preference in the browser.

To publish the app, upload the contents of this folder to the root of your GitHub repository. Under **Settings → Pages**, select **Deploy from a branch**, then **main** and **/ (root)**. For local use, run `python -m http.server 8000` in this folder and open [localhost:8000](http://localhost:8000).

# Candle Height Map Karşılaştırıcı

Candle çok kullanılan bir cnc kontrol yazılımıdır. Uygulamada, yüzey işlerken (pcb imalatı vs.) yükseklik farklarını telafi etmek için güçlü bir yükseklik haritası oluşturma aracı bulunmaktadır. (aşağıdaki videoda bu aracın kullanımı ile ilgili bir örnek yer almaktadır) Araç, cnc'deki ölçüm yöntemine göre yüzeydeki noktalardan ölçüm alarak bir harita oluşturmaktadır. Yüzey işleme işinden beklenen hassasiyete bağlı olarak bazen birden fazla harita oluşturmak ve iki haritadaki farklara bakarak ölçme işleminin doğruluğundan emin olmak gerekmektedir. (bir çok durumda haritalar arasında çeşitli sebeplerden farklar oluşacaktır. Gevşek bir vida, ölçme sensörü sorunları, sensörün malzeme içine girmesi veya malzemeyi itmesi vs) Hangi haritanın kullanılacağına karar vermek için harita ölçümleri arasındaki farkların kabul edilebilir limitler içinde olduğunun görülmesi işleme kalitesi açısından önemlidir. 

Bu tarayıcı uygulaması iki harita verisini karşılaştırır ve görsel olarak değerlendirme imkanı sunar. 

<img src="./Screenshot.png" width="400" alt="Uygulama ekran görüntüsü">


Aşağıdaki videoda Candle uygulaması ile yükseklik haritası oluşturma işlemi gösterilmektedir:

[![Candle Height Map Karşılaştırıcı demo videosu](https://i.ytimg.com/vi/QkKQiAViD34/hqdefault.jpg)]([https://www.youtube.com/watch?v=QkKQiAViD34])

Candle ile alınmış iki `.map` dosyasını aynı XY koordinatlarında karşılaştıran tarayıcı uygulaması. Klasik Candle ve v3 biçimlerini destekler. Ham ve ofsetsiz Z farkı, tolerans dışı ölçümler ve CSV çıktısı sunar. Ölçüm dosyaları tarayıcıda işlenir.

Arayüzdeki **TR / EN** düğmeleri ölçüm sonuçları, hata mesajları ve CSV çıktısı dahil uygulama dilini değiştirir. Seçiminiz tarayıcıda hatırlanır.

## GitHub Pages

Bu klasörün içindeki dosyaları deponun kök dizinine yükleyin. GitHub'da **Settings → Pages → Deploy from a branch → main → / (root) → Save** yolunu izleyin.

## Yerel kullanım

Python 3 kuruluysa bu klasörde `python -m http.server 8000` çalıştırın ve [localhost:8000](http://localhost:8000) adresini açın.

Uygulama açıldığında örnek ölçümler görünür. Kendi karşılaştırmanızı yapmak için A ve B alanlarına iki Candle dosyası bırakın. Sonuçlar tekrarlanabilirliği değerlendirir. Mutlak Z doğruluğu bağımsız bir referans ölçüm gerektirir.
