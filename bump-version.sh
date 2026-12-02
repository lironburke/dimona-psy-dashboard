#!/bin/sh
# מעדכן את מספר הגרסה בכל הקישורים לקבצים, כדי שהדפדפן יטען את הגרסה החדשה אחרי כל עדכון.
V=$(date +%Y%m%d%H%M)
sed -i -E "s#from '\./([a-z]+)\.js(\?v=[0-9]+)?'#from './\1.js?v=$V'#g" js/*.js
sed -i -E "s#(js/app\.js|css/style\.css)(\?v=[0-9]+)?\"#\1?v=$V\"#g" index.html
echo "version $V"
