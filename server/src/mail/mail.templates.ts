export const LOGO_CID = 'geopulse-logo';

const LOGO_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAswUlEQVR42t19d3yV5fn397rv5zkze0ISIIS9kSWoIFZFFLWAgDhba9UOraO/tnaCv7a+tra+dmhrnbiNVcS9QBFk771HQkL2PvN57vt6/3jOCQlJADUBfc/ncz4hJ4dznufa1/e+BqGrH8wEEL6ZDwaIYv/omgd1PrGbP5NBxPj/40GYN48wZAhh+3bGfffprw8D4kQnantR8+aJzCFDfIbHo3Vd3TdKDURKCtvhsKjMzAzjggvsdu5bdIaQGV+J8PPnxwnPAJCz8KUeJLgfaeoNVt0ZlEhsJcGKsPSLb5bI2w0sJYketaUBfuOFBgJVaOYiEmrPkYjnIIhUCwHEl2XEl2MAzxNxwmctejHbpXkCMY1i1vmIap9zQayEYdgspP0Ntf6xf+hE2HYeawwnZiJJ4VzTLqGFL22SwIrDRIfi2o777uMv6i/oC0t9jNPdCgszpWnNEKDxrFUSNNvk9QbJ74lCSuZIRHJ9o4sbmlwQksHqm+WJSTK0IvJ7LUpOjpLPY0NrcChiIhjysdJumDIIiM1C6deLZl13oAUjdOczIP7BzJS36KXpYL4Utk6DpIBITgyBJFn7DiarLTuz1L6DWepoZRo3Nfk4GPZ+Q4MgBjOR2xWlxISAyEyvM/rklxtDB1TKgf1qyW3YuqbeA6USIGUIxEuVDLx09MrbgmAW7frEL82AGPFzXl+QLsl1G0OPhlJBkZQUZGgZXbIiL7p0dT918HAeQhEXOBa+CQKE6MIgrstjH0AzwNr5CQBulxJ53ctcE0bvdU2dfEgk+iO6us4LEgkk6QA0/bt45jX7T1UT6FSJn7eosC+xfTfbOosMUU+pySqy+PO8yKIPRurDJTnQGjANQAhuJ0rqCuIci0AY1HXfQ23vx7IBZojszGrXJedvcV855QCiEUY4msBSRiXzvw/PvG7lqTCBTmLzBYh0zzdfHqU1302WJeD3BzgadYUeeWastW7zYGgGXCZ3KbHbvzbA0s5PQwDyNEZZcaZYNkFryAEFh32337RC5nZv1LV1Xhiml4mfKZl+7TsoLJSYM0d19FHyhJJ/wQW6x+sv9dHMv4JtEaUkBXVxSXLgDw9PUTv25sNlMqQ8PgHretusmdhjhnBOn400oPsh2LZAXSgJgvg0XYdzv1IyDAkur0qJrljXW2Rl1BiD+tZwY0CToPHJc2ccbZh17SEUFkq8+iqfOgOYCRdcwHmFhWlk6F+zbXtFUlJQF5UkNf3xH5dyRXUavB4dS0boDNhlQrK3UT489w1xw7m7sepAOvZV9IQh+TRfj8MI02SEwm5r3ebeIiuj0hjcr5YbgwxDjkm/Yfb2uhlzqzBvnsDSpW2Y0L7ezp9PYBZsWj9g284Sfm9QF5ckNf7hb5dxbX0SPC4Nrc9sZsVMfLTOx/sq/IjY5hm9Fq0JpsFQygw++syU6NJVuZSaHCbLNqyo/nFmYWEC5s/n9ky06Mjp9lj00uVgjCHDqGdbGYEHH7sINfWJcLsYmr8eaa0hNdyGhvgaxFnMjkmybDP42PMX6sPFSfD7G6E5121Y3wURY/78kzCAmXDffZzz+oJ0DVxBWgUoNVkF//H0eF1alg6PW0NrOoPJqQagAChyfsYtgQY5r8few2eMCYbBCIQ8gX88dT4IEqBGIjq315svDMR992nMmydOpAEEgAlyJimVKpKSgpHFn+fZ6zYPhNvNp9nsOASnGKEZBIYgDYM0S9gq2bkDYraVlxRL0jDBEOBmPxBnCp9WJrhN1geKu4VefnOQSE+JsLKErcRczJsnMH8+t88AB2bQ/d98IUOQmABGgKFlZNH7o6H5dLo2DUCDQaQhSLEEA2yIJvabBzjdt1JnJS7G4O4vgoi5IeyhwTmrOSf5Xc7wf44E9242RB0AJs2SNMsYQ/TpYwYDpsHRT1aM1Ecr/GS6mghqUN6YQYNBxOBjWnAMjHv1VQFAhSx9DjOSRWpSZeSjZfn6cGk2XCZ3cYwfNy+StCMU2qQGpHi3cnbyVhrYfYcY3L0MI3rU6uE9AyItM0yIJPC762dxTaOfb5qw3PjzD/5pB8sTxM7DXlpXnMo7SzJ5R9lALqkdSrXBERSxMwGABQEEBUbXRXAMgiEZtfXe8Fsf9Pf94MYNXF4lwGoygG2Y3x4aOmeOdsRPjiZWFkhSdOnKAdDayTq5y3RAAxCkWbIgzem+VTSg26f0rQGb+TsTi2VaQZARFrqm1ENr9iXRE5/mo7TBqxXniBvGR8jriqrFu/vqhz5yUf9uAV2QWcdXDCmXt007REhYpaxij35pTTfxztZhvL30XKpoOJ8Ue5kIEFDgE+RCX1WkpIS9dkt/PaduB0wjBMVDsj/4wF9+ySWBOLBptEQ58woLcwGrN3k9QbXvYLI6WJwL00AXRT0aAJFmwYKi3CP1fbp48NvqhxN3yYJhjWwddcvn13TTHzw3BIeqBlJNsC+HIj0QVWmwtQc+UzPxh5ToCdPiXWfx7rLecMkwGbIWXrNUp/j2o0fKbjqv33bcNKmIbvz221xTtBiPLingt7dMwaGqK8lSKSyoWQg63ReYBuuqmhRr3ZZs9+TxxbquKcMMVA0BsCZucYyW5ke47QHa1j5K8FZaW3bmIxQxu8T8EBQ0JAHQ3ZI/xMyzXsLPLt1FSRlR8f6KTP71/efRtpKJurppNKIqiziWX8XzbUFA2CZ+duVlDDgwhCEAzR5E7O4ibHdHbXA0DlZBrzzYQI8v34x+mct59pjV9JsZu/GbGbvpn+++rResnkGHqmaRhsmiC5gAMGxF9tadOe5Lzj8EbiQiDAawBrNn8zETFPtFg3o7lyGg9h7MhtZdoZhMiqX2u/bR+QMe5z9esUL2zA/h8fd66pfWXIS9VVMpFC0gZjARQGAWpGMmkFploC4jdgDCFPs7g+K/EYNBpHQSVTZNRGXjRLG+qByPLv2ALx36MeZdtRM3Tvy7/v2bn8iFG2+m2uDZ7EAZ3ImMIAgBdbg0i8NhAxI2k+jVEk8yWv7CWmeTYMWhiFRlFWkQorOJT6RB3CPlLfx++r/4itFVcsWuJL7t/1yBLUeuF2Erp5noDp4uYrinPIUiALRiELeCFJ0wLqqyaU/5jXyocgY+3l6In1y8UDw4dxOuG3cvfvLyNdhRdgsAAeokbWAmCAFdW5vM1bUeeLwW2yq919NPew7fdFMYDDr2JZ98YoCRTNKwubHRxY0BfycywJFgoiAm9H5Av/mjP+P8QbV098tn8fVPPUhrDv0cETuHJakY6SiGU1En4TUiRlhmgxQpTqQdZTfTPS8/gmsfu1BlJVj67bue5ukjfgqXLCcN0Zx/fNWHICAccevKGi+5TAtEvqjLlXAsD4ipbub27R5iJLGQNjc0ujkU8oCoMyBmDYaAoABPH/ErfvsnC436iKRZj17Nz6/4B9WHz2IJFYu0vijRucXzVE8RJABmSQohuxc+3P5/6Mp/305rDyTiX9evwF0X3s1eo5gUy5hz/qrQNWDZUlfXemEaClA+040kB3Obd0wDRFISO+B6zCR1Tk2PQ3y3UcK3TbodD8xYg8U7k/W1T/6C1h++C4CLBTQYEkIQpASkRLuaR7HULG5cmB3hiD9bv+dkcITDCIIGQYsDlXNx67N/Fk+tyOXvTz6k759xh07xbYjlJJ2jCTJ+UEUMrfjEaGinnalCQCDE3z/v1/T7aTv47W1ZuOXZB6m0/lIWpJodnhDgcAhcW+M8w6E4ExyCMgBLE6K2gKUJmgFTRuEyQ3AZYbhkGAzAbn6PaC4goBMyQgAQLElRXXgk/+9b/xAPvT+QZo0qwwNX/Y59RhFpdI4mdHpd0KmYBkKYp4/8Je68YA8/v6ab+N1b91NjeDBLssGx7xYCHAzA6DcI3jnfAQCEChfA3rsT5PYSojbBY1jcLbWEeqQWU5+so5yR2CjyUhq1x7QdWWfCkZokqgr4+UBFNxRV56G8sQeCES+InBCV6EThtGQJRWE7h5/8/M8g+hnu/tZu3PGte/nhJX9F1O7eaY75NDFAk2apJxT8nf7znZVYvDMZv337DzHiq2bikwCHwzD6D0bK469CZnYDALinXIm6m6+CXXvkqDhn6Gac22evOCu/knukhWAITbYWqAmYwrIESDAEwJMHlMFlatJMVFHvxuaidL1sX29ee2AEldQVOJi97JgJDMkCmiyVgSeWP0jZCT/in1+6H8U1f8DL6x6OBQWdfuBjdMEZkSYFyXkp7/B/rntL7ijxqLte/qloCA+LEV+2jhBC8My8HiKrG3R5GSBIy7Qs4X/g/j11Ta88h3FjowiHwbtLk/j9Lfm0uyxHVzSkoTaYDlvLGDlYpPqqkZFYh37ZR3lUfimfXVBJFw49KoqrNuLdrQXqzY0TqaimDwzhFA60zwjBBEVRlcF//Xg+emf+lB+6ej22l/1HbD7yYxZQJzzG/RowQJOG0D7zIN0/45+UkKD0dxfMFqX1l7QhfvMtC4jkZMCyAMMABBGHgjBy+yWKUC/Nz37WF0t2DsPByr6oD2Ww0g7NqTX9uLimNwDg011g/6p66pV+AOP7bMe3z9rLN0/cIS8eckgv+Hwk3t08FRHlgSnjR6ptzZGAoobwYP71Gz/kYd0fxBPXvcKXPTKcKhsnsqBONUVGVxh/MXnAv3na2Cpx97OjeGPxD2OZrGgbnkUhMrNhDh8NjkQcx0tErKIgw5ch719xo71kRX8SBjk1RgRIQ7coHqQWdeSxH4IoopJpZ/lZvLPsLHy47QCmDFuBOWN2y19MW6VH9CzhRxdPR0Vj7omZQIqK666kOws308I738L14x/jvy8eDWZPZ5qiznQqijQLzkpcov54xQpavTOJ39h8B2m42i2BEQIcCsEcdTZkj3wgEjkm1UpBePymKdIHIBIheFwaMl4DxCKW24rYIQ05/2YBEoLDIeKGWlaBOs12lLmkvoCf/Ox6fc9LM3lTUaq4aNAR+us1z3CP1AOI2ieqYBNMYKw69GN6fGkefjNtLw/IfpEcYLLToiLRmYLPkqKYPfpZ2TM/xPe9dSk1hIfG7Kbo4DAb7kkXx0JObpPAGOPGawfqYXFSODweTfUZgMT5D1HS/IeE0ac/sRVmuE3G1tKz9L2FN+t3NuWLXulN4oE5L1LPtBMxgSCgRVSl8b8/uZ4tm3DXxQvZY5TFtFl/nRigSYPQPflj/GLaLjz+Xk9sPnIDUweqSsSIRCHy8sLmeZMtBIOtky9BQNSCOWi4IH8CoE6SC8WjqX6DkfLEf+G77hb4rrsFKU+8BqOgP3EoSPC6NOpDGfyXD76nF3w+lHqkBvGnOS+ie3IxLCXaTTwZggU0imum0c9eHSmuOq+cB3Z/lTrxbKSzGCBYgOniIYuEL9XSL66+mMJ2NjqCeImgrXDUdcfNG2VWjmAryq2cKglwNAzZqwAytwc4GsUJcalYNOWddYMTTVWUQVeWQWRmwXfzTxzzBggYkqHY5AXLr9aLNhWIgvQmumvK6+wxgzHkl9s9I1fs5sW7Zupgg4Gbzv1Yu2RtTAv468AAR/pTvGvoRxfs5LdXZGJf9WUcg4Pbk36KasI5BUu8V84limrZrvQpG5ScCmPQMCAabhP1tIu5eL2AbTvRlMsNrquF+8JLYY4YDQ4EACKCJA2tDfxn6Sy19lCGmNT/KK4a/TYUUwdZs2AiRnnTefTQB33p+kml6JH6vnNG8dXNkOgc+8+gAd0+4YJBjXh+5RgKRXrFbka0QWCUJk5zl5u/uG6TbDKHsR055qCZW9d+koA5Ymzs9RMwwLZBySkwBw5ztCXOLK1BvgR4r78FsC3ndYaAlBoNwRT87aPLuTbgkjeesxV9s3Y5pqgNUR1foJQPH2ybTPArGt97WQu4/IwygMGQ2pRNfOHAjYxKF28vmRSr0OT2/BoxQV/Y5wNX99HdhSvJzyrKIIcyMM1WZghWBObQs0D+REDZHTvfSBhG34GQvfsAkfAxcyUluKke7osuhzF8lKMFQjhO3WVo7K0YqJ9ZPpJTE6J09dmfwJB2u1rLseO4otpJWL8hhWaO3st+14EW1RZnjAGamEHJ3q38nYnF+tkV3VEVGMNxSTte+m1NnJVYiatH7nCFMkaRlPFGCJDhgr1l/TEgjggciUD0KoDI7QmORto3Q0RANArXhEkgnx9tTvGUAvn88F3XQgscqhKEAJbsnogDFQl04cAjjhbo9hoOBQsAwUhffmFtf0weX41uyauJGScB+7qYAbF7oezErTKtf0C8s3WYiKo0tBv9EEMzMDxnrZnZ12uI9L7aCrdKaQNPPQJdVQGKa4JtQySnwBw0DOjIEWsN8nphjjnHyaaPZ5IwwI0N7WgBCIZgVDdm8itrhnGGP0qTBmyEiNWmtXOOTZoFVh8YR/BoKsjcHhM0OnMMYAgWxHpgtx2MsOBD1QNjSWlbtdQs4HUpnpS3zW317Cf9KV4oS4OZyOOBXXwQ0c8XQxUdBEzXMUkmgjliTGv/0Mr8RCB75MMcPLwljN1aSJQC+X3taYGTQa89OJKONngwcUARp3hrYDO1iXDiiXdV40AVPOSl8b33sUGNMRrymWCAI+WCgmJIbqluOOKhukAfgNoL5hhKAxkJRzE8r8qFHsNitthp/3F7EF25FLqpFtb2TceIGIMrzKEj0W4+QAREwjBHnQ1KSm3tJ4jiTtfxBY2NcF98OczWWiBgEFDRkKtWHcjGoO716JVxwKmFahOZCSaAA9Fe9MmuFIzvXQ23UR4/HjozGiAk2O+p4LMKGrD2cCpHdB4bEpBSNJ9uSQlIk0lIoEfqQSOlt1+KtL4cjZkfIYBwGNGlH4GkG9aW9eBQaz8gm/1AtLWJYScHcE2YHA/GYibJh9B/n4OuLAdcpsPomC/wxrXAMJxrM0wNGyZtLO6NRB/TgO5Hmv92/NOQIMWZvKUsW589IERJ/lIS8jQyII68ONKhUVcHHaw9Ep5kHLbf/dDk8vJ0rqs5drLV/KwCN9TBTg/ucBt9ekp/qpe1rQEmcnthH9wDa9tGiKRUqH27octKQS6Xc1u2kw+Yg4Y5CVUL7WArCpGdC2PYqJj5cZoCORpB6PnHEfngTQh/AqBVTAvq4b74chhDRkCXHgbX18Wurxp6w85udkNpWPc0D3BTvc01VXTcfRDX1miurjH1pysTo6CjKlx3gOtrY0UydAyZ+gIMMb5QT5ZiApFzQ2Dhuf77cJ3/rYFi16C77UtGe1TwA3ezJB7PaCKIS0YPcut+PVlr5xRLM+DxILpiKbiuFiIjE7qmCvae7ZA984Fw+JgfGDkW4UWvtA5TwyGYE86H7J4Lbmp0XvZ6Ye3YDHX0CEKLXoZn9o0gj8fxKVqDPC4k3PM7RD56G+T1AawJioHMlN4ycMFUPmeMV9/anxG1qR3UkwAicd7YKeb+MYP0n56fFH3nTYRff1E0a3PLDtFOYwADcLvC7DODIBLc1MhJd8xP9t10GyFkZQLiVlf/fPAvJ52w+Y9snsTRMNgKAyQIxOBIGNHPPgYMs1nirU1r4b7kSueLhXBwoSEjWvsBcsyN69wLEOtTc143TVirlgHMUIf2I/xWIXw33Q6urQKkCQ4F4Bp7DtwTLwKzbr5WYqTBUtOQQOCfXhC/A2ov7iONK8AMjMyG55zJMPoO4IZ/3FdHCQkE1pqiyo1A1H8q8ZFxCnUtGmFb8Dl9t8hfX7FMl5aZLn+vFE+PudfrimqANbOQTteG1ic8LXIOM4hARGAGPG6ofbthbd8E8nnBSjkE3LoRCIUAx762woXswwcdiVYKlJgEc9TZQMscwbIQXb0MEAJkuhB65Rl4Lp8F8ngdLSAHBudgoNVxAoM41uR30lpYJtIsiElrQhMJz/S5iIy23rICRXUiO8Pml1YN5OdWXgaX0dF5wxf3AeQ2LOqTFaC8lCDlpgecGpdjAcep1w+xU5YRjYJ8flib1oLr6wBpAKxBbg/UwT1Q5SUg09U+LiQlOBSCMWgYZO++4JipIo8H6vAB2Lu2gVxuwO2B2rcbkSXvg5JTnFxCqXagDfrCYxtavdk0FOWmBygvNUgFmQFK8EQ6zwcwE6QAdh/N1z9ccCFs7YoG3rDDV9oR31U3mAjbBJATCoiTTSDRApoBSYDLhKooQ+jVZwGPN9aRzoBhQNdUw969A7JHb4fgLXCh8KJXQCTAVhSu0eNBXl8zA+D2wNqyHrq6EpSS5hDb60PoxSfgvvAyyOxuYNtuP6Pm2PUBYPPEN0Icw3mJAY+B4GvPRaJv/n0k+RMNbZCFkrpMSHFKQmmcUrOBJOBIbS4fqs51nLBG05r/gb1xE1yTJlfKsaPWcE1tkr1m/bknUl85euAeys5o0Gt29daHStJDrz/P9t6d1ApCIHL8wOZ1jh/gtrgQWxbI64XrnMktsl8GtEZk+ZJjv7MGeTyw9+1C3fevgnf2jSCXO2b7qdU4AkryB8TZw/cgHDXV6s0DYdlGO0rBAEgOG7RB9O51RG3ZMSz63ju9w68/nwAbEzjuhOPV2qegVaceBRmCnbKO5ovW4eefMALvLNhplf3yf+Q9bw4y/rVxHBjuNtFDHAf63oQV+P20NXh6wXRasmsKkhKZfH5qhd8wx/zAhlaZbTMulNcLas8OGH0Hwug36Jj0GyZ0dSXsrRsAt9dJ8JoRUT/s/bvROP+nbaWfoBFVggdm7afXbn2GF2/Lo9+9PQB2czJGx4GPpCf3fM7+4A9vGJff/lt5uL43kpNtuEg03/UXGJ1gfKG2m/iHxovsklMgE9zdjLUijyadb+v/HqlFxO7WNnYgRtQmKte9SaVux9jBFby5OlaHrNu4CHK7oQ7shT5aAtEtx7HdcVxoyAhYW1bDHHceKDUDXFft+HWvD9FVn0GVFjvRUsvP1dpxwl5fB2CeDTF8QBmS81w4vDGfvUkmDKmPM6pxeN02xo1uEjCzhS+tJ5IlGIqaNZ9PXyZMzAocCHXDhr1J9rieNewWpWQrQCmGUjj2dGYq8KGKXCqrc2FkzxJ4ZRNs1Q7mwo4011TB3r0D5Ha3ME/CwYWI4Bp3bkzKj8EN1toV7QNyMSa0vqbY07YJAhojcg8hGgLvKcmFbTu5Tpv3KkCiRg/JLpNbd3u4PpDHSn0lQO4rnweQzQm8vTxb5uQHkeQ7EAPj2gJZkoCK+jy9+VC6GJlbix7p+6F0+6O+mv3A2uZQNI4LGf0Hw8jrA2P46GPZrzTADXVO+On2tA/cdZTZK01I85fThL6l2F+VwAerCjpARDUxwD5XEb7Vt8ZeU5TKYTu7g3zh9GgACJo0C2wvHUhIUOiRvDsmkW0TGEGaQrYHn+0t0D6XogkF22LZIrWbdcfygVa4kGVBZufAPfXbkClpjrQzQB437P17oA4fAHncOPXOHgcip+E9tnLPtCAv35NL1U3ZkKLtcWp8emWqf6/I6h+Un+/tTZZKAX21GiHRGYPV+GjdUG0Ve2jioK3aEIH2D6xj7mPtwZFUXOulb4/aw7mph2GptgcgOpYPHNjbGhdSCpSQCP9NPwY7iKXDLJcb0VWfOXCEkF9I+jnJ00Czxm5E2BL86a7hsDV1WCFBBAzPXQsAvLd8MDFTu9D7aTRBgolAtcER4vll3fmmcUWU6tkUzyfbzB4yBFNpXS+8u7WA81JD4pKhy9DRXFTDhK51cCG43DF770ATlJJ2LMoRAohEYK1d6SCczKcu/bYmMb7PKh7Vo4ZW7MumnaXDYUi0k706qbLXKKZZo3fQ1g3JXFo37swfyMTNUNRO1+9tGy7TBgSpb/ay48oGW0dDmkkv2jiZjtR6ae64XTwoZwsiqm1xVNwPbFrrYD0tmWTbLTTFDXXksANneH2nZn6IGJYS3C2pFDdPWk1hW/ILq85DyPJAtFOkRc7RK7JTVtDUs6vUy+t7U0N4ULuFB6e9KiLmcHl72UTVcMhLs0evZJdR1dy1eLwWmFKjuCZfP718FCW6bXHXxe8hzV8NW4nWrXW6XVwILQtzmQGXB9bGNeC6GgfOOJXr1Rpwyaj4weQ3RH5aQC/cUMBbikfHytdFByd/tpjUdzEgWSzfM540m1+PshSGZEGgyoZJ9MjHffg7F5dwz9QPO7SPzE4b/7ubp+r3d/QQw3Nr6UffehWGsGNwNx/LB47Dhbg9t8KIrPjkWH3uyYjPju2nWWMXiSlDi/XOsmQ8s3w6NIsO/r8izYQ0/zp159Qd/P6KTH2gcho7QiC+LpVxihTceGPzVIZNuHzEe9oUTR1UjzmVzhHl5kc+nqH3VyfQ1KFFdOM5r0CQHXOC+nhcCG73MbsfjwAMF3RFGewtG0Cek5gfIoYGwdKCLhn2Pt107mYORSU/8O7lqAlkwJC6A3tOTKRpXO+FsldeiB9beq4I2nkx4SJ8nUoT+XDVlfTIe/n025m7qE/Wq6TRsRaYUqOyMQf3Fl7LxbU+8Z2J23DHRc9woru2uWBWEMdxIQfzb1sNYe/cAlVaBLhcHTlgp8/MUgRJUbpu3Kv0s0uXQTPxzwqnY9fRYSeAjRVpCM5KWKb/evVyLNuQShuK53bm3ADRmZPchKWT9NMrZ3Ow0eC7Ln5Ne4wjHTa5MQuYhuaimgJ9b+G1+kiNX84es0/+ceaT6Je1o7khz+Via9sGblPxwE4EFF3xqZOhtsV4HMJrJkRsgeykYvrZZU+KH124AUoJ9YtXv80bisacgPgMgFgigjljn6KsZEv/6b2LqCnSrzP7xTqzP0CwIE2Hq2eIXy8cTrMnlNOk/o8eP4q5DRNchqai2gL+6Us36s/2dKfR+VXi4etewdXjXkOa7yiRQWr3btJHS1pLuZTgQBOi61cxXG4HyybSzdGUrQkRW7DfXUdThnxA//eaBeKKkYf13vIkfedLs2lj8Ri4ZccHJgRNigUN6v4Mfn3ZbvH0pzm0oehm7uSR/KKzdxGQZlO/ueU2vXW/X/91zmc6P72QNMsOO8+ZBVxS42hDT56/6Bb9yJKzYApN/3PpGvrbtU/imgkLldc+YO/fZZPLxc4UWw3yeNjesRVq3x4il8vppowqgajt+J2spCM0ZcgH8sGrH8Mfpn9COalB9crqvnzPKzdjZ+lwuGTbrp1WPo2lTvetwUOzX4GlSP3zkxsoYmd2drdkZ7coCRakRF1oFP/ohRv4nbufEH+Z/bi++ZmBoi48vMMmNyc8ZURtH7+w6mpevX8oXT3+M7pw8BH8Zvoquqb/Sohu15M2hjNrBc1Ebq+wDuyyNEeDlJhB5JV1SPbVUc+0UpzV8zBN6HuUe6YFKRiVWL4vW7+4egI2F42DjtWFdnxUqMGQ7DYqxF0XPsijewfo6sem0OHambH+MPl1b1N1mhp2lt+Ee17azk9893O+d9p8nvfGoxRR3TocC8NMkMSQBOytHMJ/emcQv75uK00csJUm9doXKSj5yG2O7CWSM5KhGaqhLmIN1wvoyZsqhPAZlJMc4FS/hRSPhbAleH9FAj+/qp/6dNcw7CgdgVDUC1MCBvEJiO80lxMszB33O33r+cX0l/cLeOnun3bJxpEuYkBzOQe9u+1e/Pm9u+j75x7ioqpf4onlD8JSGTFzJNuvQgbgiiVEO0pH8K6jI/DfhOpwzns71fiPN/gmXtWLUpKCId66NOorPSITu7lh27Y+VJVIaw96sacsk/eU5eFQVQGqm3Jga+d0Ki71HUMHupn4lwz5Hd978Vb6cHsqHln6K2HplM7ujuzqRm0BgqaIyuK/LXlQdkv+sfrl1J3M/HN66vMHKKKyWJ5gXFj84MdlaIAJtU3poiZwnrXpFdQ99kIQpoxQcuJ0cvmEZhtgIg5GEmEpN6LKAHMMpm4mPJ2kOkHFZkdEcMmQ+fzoNZ+KA1Uefdcr/ysaQsNiYxXkN2lUgWOKnPb/XHXfW/Pgdf8W91y4izITb+eHF/+W6kNO4zZOMDwvTjRDMANMLp8gkI+YfVxvp4LrWuRZsVpQU7BzWh4b4nRiwnMs2pHsNsoxZ9w8/tXFW8XeCi/fvOBuURMa25XEbxUFaY+HmqOClhNIvjJMAS3qwmfhnlf+SU98ns93XnSY/371L7hX6sLmkZInm80Tb0XVGtAKzJohwTDEsacgbnEee/KuSuc7iRRLTk9YSb+aegc/OHMTVh9O1nMff4CK667o1M54FR94S8RKtx1bmQlEGwgBZpVAPq8FtyuKcNTsjGybBZQIWvn8tyUPorjmfjx09Xo9IuchurNwG60+dCtF7OwvOE7yq7RF6GbCSwphaN4C+vOMV3lUnyb62/sFeGTpL6khNLzTJN85LtVI8kdh25LAEcPnamppqxkA7ZgzJwpBdWTbJqWkRERCQiBW59gZiYdkAY2InYuX1z2MqX+7DmFL0MI736J5036ke2e8CiASG5IU1wjdyZM8VaysUIBBOjtpCf9w8g/1e3c9owflhHDDfy7mv3z4KDWEh8dMo+y0PQdud1RmZQY5ahtEImBFjAYAwPz7Wo+t1ESVgoUgj8cWmel1uqgkq7MdMwBTbDpyB0//11C+ZvxT+O3le/C9iX/Fz15fzIt3fBvljZNIKX9sdlxcKwitB/bFtdkZHMHNQ/uOH5fD8Y762FxSmzMSVupx+W/jT9M/FzlZUf3kZ7nyX0uu4UM1cwhA8wCpzlr0oBWJ5KRGkZ4SRijs10x1Jdu3R2KCxvGxlbECVS4CtAA0RJ9eFVi/pX8nj2gRMdeqqTxwAf65ZCx/tP1F3HHRm/Twd9fpYO1meujjPvrDbZOoqPY8BCIDHa0gtBjP5xBWwxnOFN+gYYhjkxU5ViyO2ORFr3lId0teKSb3/0Td/a0dMic/hE/XpenbXpgm1hd/FxGre3NdaOeGmgylSPbsVkF+v6WbgiYMozi2DEkcG9y6fbszflNhF5OIcChiuoYNLI8u+uCkxaVfMk9wTJLiBLH96K1818uX8WNLX5M3jv9E/+bKPeI3c3di9aZX8PLavrz+8BhUNA3ixnA+WXYWNFykmNhjgM/AdvY44riwL6Q3ls+kO86aS1nJp/2x6/0zbgB8J7y+M80AJSTQ899YQr+/Z3K0sro/i9mG3S0p03P95X+g46572g2Af3H1h+L310+i398wmd4+MFE3+Q+zZQuS6Z5n99z8z8Q7nvlK92wK+bT6kJdV5qZ7Lr2Q99z2Z6jS4rY3I4hM4oMHPTRt1Nv8r7nv8jXzP+P75q3j701eyvMnv8HPTF5Niy5cR9fP/jfdNP8TvmveWl537lI6mPs+S8N45M7N/oGfrj7cV1s2mZ4k7X3u+z8k5M4mK2v997cF7/jX1iU5t93wC1557lqe99DHPPvRL1lY2eQ2R1q6+fB77eY/r5m4jC8+ewXNOv/f/O6c1Ty27158Y/j7/N4FH9D35v6Pvr3gQ/rOtI9o1sWfs4jS1s8+q13V7y6l/z1/G20qGUJNNZ/Q9z72b9+w+mB/W4lG4zW9v2hK4A6vQ27L5u64hH85fTfN/eY6e5V/I1eM26mW3b+d+6ZvoX9d9zC9O34y7L96B16bsos/nXUp10X40o9+b9N6sRbjnsR96p37/Q//m0jya+fO5dO/1n2B9yR1UFRkT28oX3yF52jDAkd5i2yG9t6of/e2B6+jLuy5GTeNImJK6jF5VNZ7p5x7P9Z/6Hdt7d0G6XI45i+eHCEe0rSiQ4525/bDX5431x65sD7/Y/0O2d22DqqoEeTzOf5u6uF6W9sJ34y3w3XATyO0Gh4JQy0u0bqw3uV3+G4V/7m7q5fV69dGq3rSqYAwVVV9Btm7+X+07kNidzgDGmF5N5HHDqq+P7Y31hUKxP6L95k30m4t30q4DD6Gx4YJYH6C/6V22Q48t7v+X0J3JAP3Nry9n++BeqEMHwOGw8/y3s355vZBFReCmJo59e+3u5oN7n+P2eM1P6+s49s22+oF4R9zM3o9f3q36Q+5b/aU8q1p01xP87vY/04byO6k2dCHk6X4V57m2X+h2JfvVgb0gny92X31/T+44U28s325hYCw2cD5AmdQ7u0G9tu5hKq39LmzJ9l0X/I69RhEp1v9zX4A0iDweWNs3gdzu1i6p34+4r+7X6J3zH9o3599UWDqZ1u1Lp6qq62G9+9r/9e50BuQ2vP+F7c6fJ9O8c3/L37z7Kvr71R9QeUNf2n7kTtp25Hb6tPBeWr7jF7Rp3x9oz6H76Ejp43R433P02uIH7Z9c9yJPHf4+NdcV8e/feZ1X7+6G6qY76f1Vd9D/Pn42Wza16qY73W6P475O8U3Y5b162Y4b1wN7Pnq5v71q2c4bD+xd+3G8M+7v4u5b3D07lQvj/k6uW1xZ3N/J952i5/7d+d7eX074/w9q9j/158Y7mQ9X+X4Q9+P9Z27/0H8r/m3O98e7v7m6uL+b76vO/d28vL39/2X9nZ+hZ/8f8O8u62/+qZ3z8z20Z+36P5P8F2B//95/Z9f1L53z8z20/b3z8z3c1dX/v+TfnfPz/b2r+9J8z1+l/z1gN5/27/P377P+7s/Qs78G7Ob/v371X27O+fn/bF+az2n8/z+Q3Xzav88/+Z9t53x59mdoV87P33bNz/eX6V8GdvPz/+k61/fW9c/Qs/+X9v+B3Xx55/+t63N+vm8fZ835+f/Yvrw/y99/P8vf+4996f4sf788+8uL3Xxx4//v5v+9fDnn53t7fX+O//8d5v89aDd//767X5r/N6Dd/N+7n/8d5v89aDd//6H725zn7l6ezvn74+67+f/d/P+f7m/zn2778j9/f9vN/6/71Zzn8719eb7/+13mn+uX5l8CdvPP9Utzzs//V790/9q6r7/9Hfr4f92X5r8B7eb/1f1l/r8B7ebvX3P+e6DdfHk2p+n/A7v5v+7L89/X9/8BsJvf/r8z/3fL+6X5P4AAnbX9b+7+T/8AAAAASUVORK5CYII=';

export const LOGO_ATTACHMENT = {
  filename: 'geopulse-logo.png',
  content: Buffer.from(LOGO_PNG_BASE64, 'base64'),
  cid: LOGO_CID,
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface LayoutOptions {
  badge: string;
  badgeColor?: 'emerald' | 'cyan' | 'rose' | 'amber';
  title: string;
  preheader: string;
  bodyHtml: string;
  footerNote?: string;
}

const BADGE_STYLES: Record<NonNullable<LayoutOptions['badgeColor']>, { bg: string; border: string; text: string }> = {
  emerald: { bg: '#062c22', border: '#10b981', text: '#6ee7b7' },
  cyan: { bg: '#082a33', border: '#22d3ee', text: '#67e8f9' },
  rose: { bg: '#330b16', border: '#f43f5e', text: '#fda4af' },
  amber: { bg: '#332208', border: '#f59e0b', text: '#fcd34d' },
};

function renderEmailLayout(opts: LayoutOptions): string {
  const badgeStyle = BADGE_STYLES[opts.badgeColor ?? 'emerald'];
  const footerNote =
    opts.footerNote ?? 'Sent by GeoPulse Tactical GPS Telemetry &amp; Fleet Control.';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#09090b;color:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(opts.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#09090b;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#10141a;border:1px solid #27272a;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid #1f2937;background-color:#0d1117;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td valign="middle" style="width:44px;">
                    <img src="cid:${LOGO_CID}" width="38" height="38" alt="GeoPulse" style="display:block;border:0;outline:none;border-radius:9px;" />
                  </td>
                  <td valign="middle" style="padding-left:10px;">
                    <div style="font-size:18px;font-weight:700;letter-spacing:-0.02em;color:#ffffff;line-height:1.2;">GeoPulse</div>
                    <div style="font-size:11px;color:#9ca3af;letter-spacing:0.06em;text-transform:uppercase;margin-top:2px;">Tactical GPS Telemetry</div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:4px 10px;border-radius:9999px;background-color:${badgeStyle.bg};border:1px solid ${badgeStyle.border};color:${badgeStyle.text};font-size:11px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;">${escapeHtml(opts.badge)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 16px 0;font-size:20px;font-weight:600;color:#ffffff;line-height:1.3;">${escapeHtml(opts.title)}</h1>
              ${opts.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;border-top:1px solid #1f2937;background-color:#0d1117;font-size:12px;color:#71717a;line-height:1.5;">
              ${footerNote}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderVerificationEmailHtml(name: string, token: string, verifyUrl: string): string {
  return renderEmailLayout({
    badge: 'Verify Email',
    badgeColor: 'emerald',
    title: 'Confirm your GeoPulse account',
    preheader: 'Verify your email address to activate your GeoPulse fleet account.',
    bodyHtml: `
      <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#d4d4d8;">Hi ${escapeHtml(name)},</p>
      <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#d4d4d8;">
        Verify your email address to activate your GeoPulse account. Use the verification token below or click the button to confirm.
      </p>
      <div style="margin:0 0 20px 0;padding:14px 16px;background-color:#090c10;border:1px solid #27272a;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:15px;font-weight:600;color:#6ee7b7;letter-spacing:0.04em;word-break:break-all;">
        ${escapeHtml(token)}
      </div>
      <p style="margin:0 0 20px 0;">
        <a href="${escapeHtml(verifyUrl)}" style="display:inline-block;padding:11px 20px;background-color:#10b981;color:#04120d;font-size:14px;font-weight:600;text-decoration:none;border-radius:10px;">Verify Email Address</a>
      </p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#71717a;word-break:break-all;">
        Direct link: <a href="${escapeHtml(verifyUrl)}" style="color:#22d3ee;text-decoration:underline;">${escapeHtml(verifyUrl)}</a>
      </p>
    `,
  });
}

export function renderPasswordResetEmailHtml(name: string, token: string): string {
  return renderEmailLayout({
    badge: 'Security',
    badgeColor: 'amber',
    title: 'Reset your GeoPulse password',
    preheader: 'Use this one-time token to reset your GeoPulse password.',
    bodyHtml: `
      <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#d4d4d8;">Hi ${escapeHtml(name)},</p>
      <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#d4d4d8;">
        Enter the password reset token below to set a new password. This token expires in <strong>1 hour</strong>.
      </p>
      <div style="margin:0 0 16px 0;padding:14px 16px;background-color:#090c10;border:1px solid #27272a;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:15px;font-weight:600;color:#fcd34d;letter-spacing:0.04em;word-break:break-all;">
        ${escapeHtml(token)}
      </div>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#71717a;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    `,
  });
}

export function renderAlertEmailHtml(
  deviceName: string,
  imei: string,
  alertType: string,
  message: string,
  lat?: number | null,
  lon?: number | null,
): string {
  const mapBlock =
    lat != null && lon != null
      ? `<p style="margin:20px 0 0 0;">
          <a href="https://maps.google.com/?q=${encodeURIComponent(`${lat},${lon}`)}" style="display:inline-block;padding:11px 20px;background-color:#22d3ee;color:#061318;font-size:14px;font-weight:600;text-decoration:none;border-radius:10px;">View Location on Map</a>
        </p>`
      : '';

  return renderEmailLayout({
    badge: alertType.toUpperCase(),
    badgeColor: 'rose',
    title: `Alert on ${deviceName}`,
    preheader: `${alertType.toUpperCase()} — ${message}`,
    bodyHtml: `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#090c10;border:1px solid #27272a;border-radius:10px;">
        <tr>
          <td style="padding:14px 16px;border-bottom:1px solid #1f2937;font-size:13px;color:#a1a1aa;">
            <strong style="color:#f4f4f5;">Device:</strong> ${escapeHtml(deviceName)}
            <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;color:#71717a;"> (${escapeHtml(imei)})</span>
          </td>
        </tr>
        <tr>
          <td style="padding:14px 16px;font-size:14px;line-height:1.6;color:#fecdd3;">
            ${escapeHtml(message)}
          </td>
        </tr>
      </table>
      ${mapBlock}
    `,
  });
}

export function renderShareInviteEmailHtml(deviceName: string, shareUrl: string): string {
  return renderEmailLayout({
    badge: 'Live Share',
    badgeColor: 'cyan',
    title: `Live tracking shared: ${deviceName}`,
    preheader: `You have been granted read-only live GPS tracking access to ${deviceName}.`,
    bodyHtml: `
      <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#d4d4d8;">
        You have been granted live read-only GPS tracking access to <strong style="color:#ffffff;">${escapeHtml(deviceName)}</strong>.
      </p>
      <p style="margin:0 0 20px 0;">
        <a href="${escapeHtml(shareUrl)}" style="display:inline-block;padding:11px 20px;background-color:#22d3ee;color:#061318;font-size:14px;font-weight:600;text-decoration:none;border-radius:10px;">Open Live Tracking</a>
      </p>
      <p style="margin:0;font-size:12px;line-height:1.6;color:#71717a;word-break:break-all;">
        Share link: <a href="${escapeHtml(shareUrl)}" style="color:#22d3ee;text-decoration:underline;">${escapeHtml(shareUrl)}</a>
      </p>
    `,
  });
}

export function renderTestEmailHtml(subject: string, body: string): string {
  return renderEmailLayout({
    badge: 'SMTP Test',
    badgeColor: 'emerald',
    title: subject,
    preheader: body,
    bodyHtml: `
      <p style="margin:0;font-size:14px;line-height:1.6;color:#d4d4d8;white-space:pre-wrap;">${escapeHtml(body)}</p>
    `,
  });
}
